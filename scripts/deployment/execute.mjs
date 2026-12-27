import { interruption } from "./gate.mjs";
import { digest, identifier, requireValid } from "./control.mjs";

// Called once inside the shared nonblocking flock. The journal is evidence,
// never a list of instructions to resume after a crash.
export async function execute(store, id, ops) {
  const record = store.claim(id);
  const { from, to, action } = record;
  const trial = action === "rehearse";
  let stopped = false,
    unsafe = false,
    next,
    prior,
    scope,
    previous,
    closing = false;
  const save = (stage, fields) => store.save(record, stage, fields);
  async function step(name, fn) {
    save(name);
    const value = await fn();
    save(name + " confirmed", { lastConfirmed: name });
    return value;
  }
  function approval() {
    if (!trial)
      requireValid(digest(store.approved(record)) === digest(record.plan));
  }
  function validate(held) {
    approval();
    ops.guard(held ? id : null);
    if (scope)
      requireValid(
        digest(ops.scope(prior, next, scope.catalog)) === digest(scope),
      );
    ops.requireTip(to);
    ops.ancestor(from, to);
    requireValid(
      ops.activeRelease().sha === from && ops.previousRelease() === previous,
    );
  }
  function interrupted(failure) {
    if (closing && ops.observe().gate !== "open") {
      try {
        ops.stop();
      } catch {
        /* Report the current service state even if stop failed. */
      }
    }
    const state = interruption(record, ops.observe());
    save("interrupted", { ...state, failure });
  }

  async function open(release, disposition, fresh) {
    const { finish, recheck, assertLive } = await ops.startPrivate(release, id);
    try {
      await recheck();
      if (release === next) {
        // Startup can touch persistent state. Recheck against this operation's
        // stopped trial, never against a prior day's player balances.
        await ops.data("verify", scope, fresh);
        requireValid(
          digest(ops.scope(prior, next, scope.catalog)) === digest(scope),
        );
      }
      save("opening", {
        lastConfirmed: "private health",
        intended: disposition,
      });
      // No await after this decision. The local lock cannot freeze remote main.
      if (release === next) {
        ops.requireTip(to);
        approval();
      }
      requireValid(ops.activeRelease().sha === release.sha);
      requireValid(
        ops.previousRelease() ===
          (release === prior ? previous : prior.directory),
      );
      ops.guard(id);
      requireValid(digest(store.read(id)) === digest(record));
      assertLive();
      if (release === next) approval();
      closing = true;
      ops.open(id);
    } finally {
      finish();
    }
    requireValid(ops.observe().gate === "open");
    save("opened", { lastConfirmed: "gate open" });
    ops.clearHold();
    const observed = ops.observe();
    requireValid(
      observed.gate === "open" &&
        observed.hold === "absent" &&
        observed.service === "active",
    );
    save(disposition, {
      disposition,
      observed,
      availability: "verified " + release.sha,
      next:
        disposition === "success"
          ? "Verify HTTPS, sign-in and player state."
          : "Update failed. Review failure and rehearse again.",
    });
  }
  try {
    save("checking");
    ops.ready();
    prior = ops.activeRelease();
    previous = ops.previousRelease();
    validate(false);
    await ops.verifyRunning(prior);
    save("building", {
      availability: "prior verified",
      lastConfirmed: "running identity and ancestry",
    });
    next = ops.prepare(to, trial ? id : undefined);
    requireValid(next.sha === to);
    save("inspecting build", { lastConfirmed: "candidate prepared" });
    scope = ops.scope(prior, next, trial ? record.choice : record.plan.catalog);
    if (!trial) requireValid(digest(scope) === digest(record.plan.scope));
    validate(false);
    await ops.verifyRunning(prior);
    if (trial) {
      const evidence = await step("rehearsing", () => ops.trial(scope));
      validate(false);
      requireValid(evidence?.passed === true && !("effects" in evidence));
      ops.discard(next);
      next = undefined;
      store.publish(
        record,
        { from, to, scope, catalog: scope.catalog },
        evidence,
      );
      return;
    }
    ops.guard(null);
    ops.requireTip(to);
    approval();
    save("closing", { availability: "maintenance requested" });
    ops.close(id, from, to, previous);
    stopped = true;
    await step("stopping", () => ops.stop());
    save("backup", { availability: "closed" });
    ops.stopped();
    const backup = await ops.backup(from);
    requireValid(
      identifier.test(backup?.snapshot) &&
        backup.release === from &&
        /^[\w-]+$/u.test(backup.name),
    );
    save("backed up", { backup, lastConfirmed: "paired backup and read-back" });
    const fresh = await step("fresh trial", () => ops.trial(scope, true));
    const { effects: _effects, ...structural } = fresh;
    requireValid(digest(structural) === digest(record.plan.evidence));
    validate(true);
    ops.stopped();
    for (const name of [
      ...(scope.migrations.length ? ["migrate"] : []),
      ...(scope.catalog === "refresh" ? ["seed"] : []),
      "verify",
    ]) {
      if (name !== "verify") unsafe = true;
      await step(name, () => ops.data(name, scope, fresh));
      validate(true);
      ops.stopped();
    }
    await step("previous link", () =>
      ops.switchLink(prior.directory, "previous"),
    );
    await step("current link", () => ops.switchLink(next.directory, "current"));
    requireValid(
      ops.activeRelease().sha === to &&
        ops.previousRelease() === prior.directory,
    );
    ops.guard(id);
    ops.requireTip(to);
    approval();
    ops.stopped();
    unsafe = true; // Even startup alone can change sessions.
    save("starting privately");
    await open(next, "success", fresh);
  } catch {
    const failure = record.stage;
    const held = () =>
      save("held", {
        failure,
        availability: "unverified — keep closed",
        next: "Inspect service, links, history and backup. Separate authorization required for repair or restore.",
      });
    if (closing || failure === "closing") {
      interrupted(failure);
      return;
    }
    if (!stopped) {
      let cleanup = false;
      if (next)
        try {
          ops.discard(next);
        } catch {
          cleanup = true;
        }
      save("failed", {
        failure,
        cleanup,
        next: "Inspect refusal and staging before a new rehearsal.",
      });
      return;
    }
    try {
      save("containing", { failure });
      ops.stop();
      ops.stopped();
      if (unsafe) {
        held();
        return;
      }
      save("recovering prior");
      ops.guard(id);
      if (scope)
        requireValid(
          ops.scope(prior, next, scope.catalog).prior === scope.prior,
        );
      ops.switchLink(prior.directory, "current");
      ops.switchLink(previous, "previous");
      requireValid(ops.activeRelease().sha === from);
      await open(prior, "recovered");
    } catch {
      if (closing) {
        interrupted(record.stage);
        return;
      }
      try {
        ops.stop();
      } catch {
        /* The hold still prohibits startup. */
      }
      held();
    }
  }
}
