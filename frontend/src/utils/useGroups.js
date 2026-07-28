// useGroups() - single shared source of the LIVE group list for every filter and
// assign dropdown, so they auto-update when groups change in Manage -> Groups.
//
// Fetches /api/groups once, caches the result at module scope (and reuses the
// in-flight promise) so mounting ten dropdowns triggers a single network call.
//
//   const groups = useGroups();                    // ["Recruitment...", ..., "Higher Officials"]
//   const groups = useGroups({ excludeHigher:true }); // drops the internal escalation group
//
// Each item is a plain name string. useGroupObjects() returns the full objects
// (with teams_link, sort_order) for screens that need more than the name.

import { useEffect, useState } from "react";
import api from "./api";

let _cache = null;        // resolved array of group objects
let _inflight = null;     // Promise while the request is running

async function fetchGroups() {
  if (_cache) return _cache;
  if (_inflight) return _inflight;
  _inflight = api.get("/api/groups")
    .then(r => {
      _cache = (r.data && r.data.groups) ? r.data.groups : [];
      return _cache;
    })
    .catch(() => { _cache = []; return _cache; })
    .finally(() => { _inflight = null; });
  return _inflight;
}

// Let callers force a refresh after they add/remove a group in the same session.
export function invalidateGroupsCache() { _cache = null; _inflight = null; }

export function useGroupObjects() {
  const [groups, setGroups] = useState(_cache || []);
  useEffect(() => {
    let alive = true;
    fetchGroups().then(g => { if (alive) setGroups(g); });
    return () => { alive = false; };
  }, []);
  return groups;
}

export function useGroups(opts = {}) {
  const objs = useGroupObjects();
  let list = objs;
  if (opts.onlyKind) list = list.filter(g => (g.kind || "querist") === opts.onlyKind);
  let names = list.map(g => g.name);
  if (opts.excludeHigher) names = names.filter(n => n !== "Higher Officials");
  return names;
}

export default useGroups;
