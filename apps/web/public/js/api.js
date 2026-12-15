// AXdea API 클라이언트 — 백엔드(/api)와 통신. 앱과 같은 오리진이라 CORS 불필요.
import { API_BASE } from "./config.js";
const base = API_BASE || "/api";

async function req(method, path, body) {
  const opt = { method, headers: {} };
  if (body !== undefined) { opt.headers["Content-Type"] = "application/json"; opt.body = JSON.stringify(body); }
  const res = await fetch(base + path, opt);
  if (!res.ok) {
    let msg = `${res.status}`;
    try { const j = await res.json(); if (j && j.error) msg = j.error; } catch (e) { /* ignore */ }
    throw Object.assign(new Error(msg), { status: res.status });
  }
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}
const enc = encodeURIComponent;

export const api = {
  health: () => req("GET", "/health"),
  getState: (k) => req("GET", `/state/${enc(k)}`),
  setRound: (value, mode, expectedActive) => req("PUT", "/state/active_round", { value, mode, expectedActive }),
  rounds: () => req("GET", "/rounds"),
  renameRound: (from, to) => req("POST", "/rounds/rename", { from, to }),
  deleteRound: (round) => req("POST", "/rounds/delete", { round }),
  ideasByRound: (round) => req("GET", `/ideas?round=${enc(round)}`),
  ideasByRounds: (rounds) => req("GET", `/ideas?${rounds.map((r) => "compare=" + enc(r)).join("&")}`),
  allIdeas: () => req("GET", "/ideas"),
  addIdea: (fields) => req("POST", "/ideas", fields),
  updateIdea: (id, fields) => req("PATCH", `/ideas/${id}`, fields),
  deleteIdea: (id) => req("DELETE", `/ideas/${id}`),
  comments: (ideaId) => req("GET", `/comments?idea_id=${enc(ideaId)}`),
  addComment: (idea_id, author, body, extra = {}) => req("POST", "/comments", { idea_id, author, body, ...extra }),
  updateComment: (id, body) => req("PATCH", `/comments/${id}`, { body }),
  deleteComment: (id) => req("DELETE", `/comments/${id}`),
  counts: (me) => req("GET", `/counts${me ? `?me=${enc(me)}` : ""}`),
  like: (idea_id, voter) => req("POST", "/likes", { idea_id, voter, kind: "like" }),
  unlike: (idea_id, voter) => req("DELETE", `/likes?idea_id=${enc(idea_id)}&voter=${enc(voter)}&kind=like`),
};
