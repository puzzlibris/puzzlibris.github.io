(() => {
  "use strict";
  const index = window.puzzlibrisIndex;
  const entries = document.querySelector("#search-results .resource-grid");
  if (!index) {
    document.querySelector("#search-error").hidden = false;
    return;
  }
  if (!entries) return;
  const result = document.querySelector("#result-status");
  const empty = document.querySelector("#search-empty");
  const container = document.querySelector("[data-filters]");
  const form = document.querySelector(".search-form");
  const query = form.elements.q;
  const subject = document.querySelector("#filter-subject");
  const type = document.querySelector("#filter-type");
  const language = document.querySelector("#filter-language");
  const sort = document.querySelector("#filter-sort");
  const nodes = new Map([...entries.children].map(node => [node.dataset.resource, node]));
  const label = code => index.languages[code.toLowerCase()] || code;
  const normalize = value => String(value || "").normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const text = items => normalize(items.join(" "));
  const fields = index.resources.map(resource => ({
    resource,
    title: normalize(resource.title),
    weightedTerms: [
      [normalize(resource.title), 18],
      [text([resource.subjectNames, ...resource.keywords]), 10],
      [text([resource.author, resource.description]), 5],
      [text([resource.type, resource.language, label(resource.language)]), 4],
      [normalize(resource.text), 1]
    ]
  }));
  function fill(select, options) {
    for (const [key, value] of options) select.add(new Option(value, key));
  }
  fill(subject, index.subjects
    .filter(item => index.resources.some(resource => resource.subjects.includes(item.id)))
    .map(item => [item.id, item.name]));
  fill(type, [...new Set(index.resources.map(item => item.type))].sort().map(value => [value, value]));
  fill(language, [...new Set(index.resources.map(item => item.language))].sort().map(value => [value, label(value)]));

  function setValue(select, value, fallback = "") {
    select.value = [...select.options].some(option => option.value === value) ? value : fallback;
  }
  function restore() {
    const params = new URLSearchParams(location.search);
    query.value = (params.get("q") || "").slice(0, 200);
    setValue(subject, params.get("subject"));
    setValue(type, params.get("type"));
    setValue(language, params.get("language"));
    setValue(sort, params.get("sort"), "relevance");
    render();
  }
  function render(updateUrl = false) {
    const normalized = normalize(query.value);
    const tokens = normalized ? [...new Set(normalized.split(" "))] : [];
    const matches = fields.flatMap(({ resource, title, weightedTerms }) => {
      if (subject.value && !resource.subjects.includes(subject.value)) return [];
      if (type.value && resource.type !== type.value) return [];
      if (language.value && resource.language !== language.value) return [];
      const scores = tokens.map(token => weightedTerms.reduce((score, [field, weight]) => score + (field.includes(token) ? weight : 0), 0));
      if (scores.some(score => score === 0)) return [];
      const exact = normalized && title === normalized ? 35 : 0;
      return [{ resource, score: scores.reduce((sum, value) => sum + value, exact) }];
    });
    matches.sort((a, b) => {
      if (sort.value === "title") return a.resource.title.localeCompare(b.resource.title);
      if (sort.value === "relevance" && a.score !== b.score) return b.score - a.score;
      return b.resource.date.localeCompare(a.resource.date) || a.resource.title.localeCompare(b.resource.title);
    });
    for (const node of nodes.values()) node.hidden = true;
    for (const { resource } of matches) {
      const node = nodes.get(resource.id);
      node.hidden = false;
      entries.append(node);
    }
    result.textContent = `${matches.length} ${matches.length === 1 ? "resource" : "resources"}`;
    empty.hidden = matches.length !== 0;
    if (updateUrl) {
      const params = new URLSearchParams();
      for (const [key, value] of [["q", query.value.trim()], ["subject", subject.value], ["type", type.value], ["language", language.value], ["sort", sort.value === "relevance" ? "" : sort.value]]) {
        if (value) params.set(key, value);
      }
      const suffix = params.toString();
      if (location.protocol !== "file:") history.replaceState(null, "", location.pathname + (suffix ? "?" + suffix : ""));
    }
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    render(true);
    if (query.value.trim()) window.puzzlibrisAnalytics?.event("archive_search", {
      result_count: Number.parseInt(result.textContent, 10) || 0
    });
  });
  for (const select of [subject, type, language, sort]) select.addEventListener("change", () => render(true));
  document.querySelector("[data-reset]").addEventListener("click", () => {
    form.reset();
    for (const select of [subject, type, language, sort]) select.selectedIndex = 0;
    render(true);
    query.focus();
  });
  restore();
  container.hidden = false;
})();
