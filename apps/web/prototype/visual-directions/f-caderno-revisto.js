// PROTOTYPE (#333), throwaway. Direction F, "Caderno revisto": a copy of A, Caderno, with the
// changes Levy's agent proposed and Jhefferson chose for round 3 (2026-12-01):
// - a thin stitched binding instead of the spiral, so the two pages get the width back;
// - the serif only for headings and for English (the Learner's text, the corrections, the
//   practice), and a sans for the interface in Portuguese (labels, buttons, notes, figures);
// - C's Exercise feedback (the verdict and the explanation together, then the pattern and where
//   it appeared in the Learner's own texts) and D's category-by-day table, on A's graph paper.
// Mastery Level and Recall stay hidden in the redesign (#333, 2026-12-01): no Ativo, Melhorando
// or Dominado, and no sentence that tells how Recall orders the review. A keeps its own files.
(function () {
  const P = window.PROTO;
  const { esc, num, int, rich, segments } = P;

  // A loop drawn by hand around the grade: it overshoots where it started.
  const penLoop = `<svg class="f-loop" viewBox="0 0 120 120" aria-hidden="true"><path d="M70 9 C101 10 116 36 112 64 C108 95 80 114 52 110 C23 106 6 82 9 54 C12 27 35 9 63 11 C70 12 76 13 81 16"/></svg>`;
  const penTick = (ok) =>
    ok
      ? `<svg class="f-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13 C7 15 9 18 10 20 C13 13 17 8 21 4"/></svg>`
      : `<svg class="f-tick f-tick-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 C10 10 15 15 20 20 M19 4 C14 10 10 14 4 20"/></svg>`;

  const header = (data, ctx) => `
    <header class="f-top">
      <a class="f-mark" href="${ctx.href("desk")}"><span>Grifando</span></a>
      <nav class="f-nav" aria-label="Principal">
        ${data.nav
          .map((item) => {
            const live = ["desk", "progress", "academy"].includes(item.key);
            const on =
              item.key === ctx.screen ||
              (item.key === "academy" && ctx.screen === "practice");
            const cls = item.key === "settings" ? " f-nav-end" : "";
            return live
              ? `<a class="${on ? "is-on" : ""}${cls}" href="${ctx.href(item.key)}"${on ? ' aria-current="page"' : ""}>${item.label}</a>`
              : `<span class="is-off${cls}" title="Fora deste protótipo">${item.label}</span>`;
          })
          .join("")}
      </nav>
    </header>`;

  const kindsRadio = (data, chosen) =>
    `<div class="f-kinds" role="radiogroup" aria-label="Tipo de texto"><span class="f-kinds-label" aria-hidden="true">Tipo de texto</span>${data.textKinds.map((k) => `<button type="button" role="radio" aria-checked="${k === chosen}" class="${k === chosen ? "is-on" : ""}">${k}</button>`).join("")}</div>`;

  const bandList = (data, e) =>
    data.bands
      .map(
        (b) =>
          `<li class="${b.name === e.band ? "is-on" : ""}"><span>${b.from}–${b.to}</span> ${b.name}</li>`
      )
      .join("");

  const grade = (e, fold = false) =>
    `<div class="f-grade" role="img" aria-label="Nota ${e.score} de 100, faixa ${e.band}"${fold ? " data-fold" : ""}>${penLoop}<b>${e.score}</b><span>${e.band}</span></div>`;

  // The Writing Sample with its marks; `prefix` keeps the note ids of each layout apart.
  const markedText = (e, prefix) =>
    segments(e, {
      code: (code) => `<code class="f-code">${esc(code)}</code>`,
      finding: (t, f) =>
        `<mark class="f-hl" data-link="f${f.n}" tabindex="0" aria-describedby="${prefix}-note-${f.n}">${esc(t)}<sup>${f.n}</sup></mark>`,
      suggestion: (t, s) =>
        `<span class="f-sugg" data-link="s${s.n}" tabindex="0" aria-describedby="${prefix}-sugg-${s.n}">${esc(t)}<sup>s</sup></span>`,
    });

  const noteList = (e, prefix) =>
    e.findings
      .map(
        (f) => `
        <li class="f-note" id="${prefix}-note-${f.n}" data-link="f${f.n}">
          <div class="f-note-head"><span class="f-num" aria-label="Erro ${f.n}">${f.n}</span><s lang="en">${esc(f.original)}</s> <span class="f-pen" lang="en">${esc(f.correction)}</span></div>
          <p>${rich(f.explanation)}</p>
          <div class="f-tags"><span>${esc(f.category)}</span><span class="f-sev f-sev-${f.severity.toLowerCase()}">${f.severity}</span>${f.l1 ? `<span class="f-l1">Vem do português</span>` : ""}</div>
        </li>`
      )
      .join("") +
    e.suggestions
      .map(
        (s) => `
        <li class="f-note f-note-sugg" id="${prefix}-sugg-${s.n}" data-link="s${s.n}">
          <div class="f-note-head"><span class="f-num f-num-s" aria-label="Sugestão">s</span><span class="f-blue" lang="en">${esc(s.alternative)}</span></div>
          <p>${rich(s.why)}</p>
          <div class="f-tags"><span>Sugestão, não é erro</span></div>
        </li>`
      )
      .join("");

  const correctedText = (e) =>
    P.corrected(e.corrected, (c) => `<code class="f-code">${esc(c)}</code>`);

  // ---- Progress parts ----

  const periods = `<div class="f-periods" role="radiogroup" aria-label="Período">${["7 dias", "30 dias", "Tudo"].map((x) => `<button type="button" role="radio" aria-checked="${x === "30 dias"}" class="${x === "30 dias" ? "is-on" : ""}">${x}</button>`).join("")}</div>`;
  const kindFilter = (data) =>
    `<label class="f-filter"><span>Tipo de texto</span><select><option>Todos</option>${data.textKinds.map((k) => `<option>${k}</option>`).join("")}</select></label>`;

  const figures = (p) => `
    <section class="f-figures" aria-label="Resumo do período">
      <div class="f-figure f-figure-main"><b>${num(p.findingRate)}</b><span>erros por 100 palavras em inglês</span><em>Medida principal · ${p.findings} erros em ${int(p.words)} palavras</em></div>
      <div class="f-figure"><b>${p.evaluations}</b><span>avaliações</span></div>
      <div class="f-figure"><b>${int(p.words)}</b><span>palavras em inglês</span></div>
      <div class="f-figure"><b>${p.averageScore}</b><span>nota média</span><em>Secundária</em></div>
    </section>`;

  const trend = (p, width, height) =>
    `<div class="f-graph">${P.lineChart(p.series, { width, height, labels: [p.seriesStart, p.seriesEnd], days: p.days, className: "f-lc", dot: 4.2, label: `Taxa de erros por dia. ${P.rateSummary(p)}` })}</div>
    <p class="f-summary">${P.rateSummary(p)}</p>
    <details class="f-data"><summary>Ver os dados em tabela</summary>${P.rateTable(p)}</details>`;

  // D's category-by-day table on A's graph paper: one square per day, the highlighter's strength
  // by count, the days without an Evaluation hatched in pencil.
  const heat = (p) => {
    const cmax = Math.max(...p.categories.flatMap((c) => c.series));
    const last = p.days.length - 1;
    const head = p.days
      .map((d, i) => {
        const cls = [p.series[i] === null ? "is-gap" : "", i === last ? "is-today" : ""]
          .join(" ")
          .trim();
        return `<th scope="col"${cls ? ` class="${cls}"` : ""} title="${esc(d)}">${d.split(" ")[0]}</th>`;
      })
      .join("");
    const rows = p.categories
      .map(
        (c) =>
          `<tr><th scope="row">${esc(c.name)}</th>${c.series
            .map((v, i) =>
              v === null
                ? `<td class="is-gap"><span class="sr-only">${esc(p.days[i])}: sem avaliação</span></td>`
                : `<td style="--a:${(v / cmax).toFixed(2)}"${v === 0 ? ' class="is-zero"' : ""} title="${esc(p.days[i])}: ${v} ${v === 1 ? "erro" : "erros"}">${v}</td>`
            )
            .join("")}<td class="f-heat-total">${c.count}</td></tr>`
      )
      .join("");
    return `<div class="f-heat-paper"><table class="f-heat">
      <caption class="sr-only">Erros por categoria em cada dia, de ${esc(p.seriesStart)} a ${esc(p.seriesEnd)}. Os dias sem avaliação ficam vazios.</caption>
      <thead><tr><th scope="col">Categoria</th>${head}<th scope="col" class="f-heat-total">Total</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
  };

  const heatSection = (p, id, headingClass = "") => `
    <h2 id="${id}"${headingClass ? ` class="${headingClass}"` : ""}>Categorias de erro por dia</h2>
    <p class="f-hint">Cada quadrado é um dia: quanto mais forte o marca-texto, mais erros. Os dias sem avaliação ficam hachurados.</p>
    ${heat(p)}
    <p class="f-summary">${esc(P.categorySummary(p))}</p>`;

  const kindBars = (p, extra = "") => {
    const kmax = Math.max(...p.byKind.map((k) => k.rate));
    return `<ul class="f-kindbars${extra}">
      ${p.byKind.map((k) => `<li><span class="f-kind-name">${k.kind}</span><span class="f-bar" aria-hidden="true"><i style="width:${((k.rate / kmax) * 100).toFixed(1)}%"></i></span><b>${num(k.rate)}</b><em>${k.evaluations} avaliações${k.few ? " · poucos dados" : ""}</em></li>`).join("")}
    </ul>
    <details class="f-data"><summary>Ver os dados em tabela</summary>${P.kindTable(p)}</details>`;
  };

  const insights = (p) =>
    `<ol class="f-insights">${p.insights.map((i) => `<li>${rich(i.text)} <a href="#" class="f-ev">Ver os erros →</a></li>`).join("")}</ol>`;

  // ---- Academy parts ----

  // A Mistake Pattern to review: its example corrected in pen, and how often it came back. No
  // Mastery Level: the redesign hides it for now.
  const patternItem = (p) => `
            <li>
              <div class="f-pattern-ex" lang="en"><s>${esc(p.example[0])}</s> <span class="f-pen">${esc(p.example[1])}</span></div>
              <div class="f-pattern-meta">${esc(p.category)}${p.l1 ? " · vem do português" : ""} · última vez ${esc(p.last)}</div>
              <span class="f-count">${p.occurrences}<span aria-hidden="true">×</span><span class="sr-only"> vezes nos seus textos</span></span>
            </li>`;

  // Recall still picks what to review first; the screen does not say so (#333, 2026-12-01).
  const toReview = (a) => [...a.patterns].sort((x, y) => x.recall - y.recall).slice(0, 3);

  const otherModes = (a) => `
        <ul class="f-toc">
          ${a.modes
            .filter((m) => m.key !== "exercises")
            .map((m) => `<li><a href="#">${esc(m.name)}</a><i aria-hidden="true"></i><em>${esc(m.detail)}</em></li>`)
            .join("")}
        </ul>`;

  const exercisesBox = (a, ctx, extra = "") => `
        <div class="f-box${extra}">
          <div>
            <h2>Exercícios</h2>
            <p>${a.exercises.ready} prontos, feitos dos seus erros. Você já fez ${a.exercises.done}.</p>
          </div>
          <a class="f-btn" href="${ctx.href("practice")}">Continuar</a>
        </div>`;

  // ---- Exercise parts ----

  const roundMarks = (x) =>
    Array.from({ length: x.total }, (_, i) => {
      if (i < x.position - 1)
        return `<li class="is-done" aria-label="Exercício ${i + 1}: certo">${penTick(true)}</li>`;
      if (i === x.position - 1)
        return `<li class="is-wrong" aria-label="Exercício ${i + 1}: errado">${penTick(false)}</li>`;
      return `<li aria-label="Exercício ${i + 1}: a fazer"></li>`;
    }).join("");

  const exerciseTop = (x) => `
        <div class="f-ws-top">
          <p class="f-eyebrow">Treino · exercício ${x.position} de ${x.total} · ${esc(x.type)}</p>
          <ol class="f-ws-marks" aria-label="Exercícios desta rodada">${roundMarks(x)}</ol>
        </div>`;

  // The Learner's answer struck through in the blank, the right one written above it in pen.
  const sentence = (x) =>
    `<p class="f-ws-sentence" lang="en">${esc(x.before)} <span class="f-blank"><span class="sr-only" lang="pt-BR">Sua resposta, errada:</span><s class="f-student">${esc(x.answer)}</s><span class="f-pen f-fix">${esc(x.expected)}</span></span> ${esc(x.after)}</p>`;

  // C's feedback after an Attempt: the verdict, the right sentence and the explanation together,
  // right under the Exercise.
  const feedback = (x, id) => `
        <section class="f-feedback" role="status" aria-labelledby="${id}">
          <div class="f-fb-head">${penTick(false)}<div><h2 id="${id}">Quase! A resposta certa é <span class="f-pen" lang="en">${esc(x.expected)}</span>.</h2><p class="f-full" lang="en">${esc(x.before)} <b>${esc(x.expected)}</b> ${esc(x.after)}</p></div></div>
          <div class="f-fb-note">
            <p class="f-why">${rich(x.rule)}</p>
            <p class="f-why">${rich(x.tip)}</p>
            <div class="f-tags"><span class="f-l1">Vem do português</span><span>${esc(x.pattern.category)}</span></div>
          </div>
        </section>`;

  // C's personal side of the lesson: the Learner's own sentence, the pattern, and where it
  // appeared before in the Learner's texts.
  const origin = (x, id) => `
        <section class="f-origin" aria-labelledby="${id}">
          <h2 id="${id}" class="f-eyebrow">${esc(x.origin.where)}</h2>
          <blockquote lang="en">${esc(x.origin.before)}<mark class="f-hl">${esc(x.origin.wrong)}</mark> <span class="f-pen">${esc(x.origin.right)}</span>${esc(x.origin.after)}</blockquote>
        </section>`;
  const pattern = (x, id) => `
          <section class="f-pattern" aria-labelledby="${id}">
            <h2 id="${id}" class="f-eyebrow">O padrão</h2>
            <p class="f-pattern-ex" lang="en"><s>${esc(x.pattern.from)}</s> <span class="f-pen">${esc(x.pattern.to)}</span></p>
            <p class="f-hint">${esc(x.pattern.category)}${x.pattern.l1 ? " · vem do português" : ""} · ${x.pattern.occurrences} vezes nos seus textos</p>
          </section>`;
  const occurrences = (x, id) => `
          <section class="f-where" aria-labelledby="${id}">
            <h2 id="${id}" class="f-eyebrow">Onde ele apareceu</h2>
            <ul class="fw-occ">${x.history.map((h) => `<li><span lang="en">${esc(h.text)}</span><em>${esc(h.where)} · ${esc(h.when)}</em></li>`).join("")}</ul>
          </section>`;
  const nextStep = (x, cls) =>
    `<div class="${cls}"><span class="f-hint">Próximo: ${esc(x.next.toLowerCase())}</span><button type="button" class="f-btn">Continuar</button></div>`;

  // ---- Default layout: A's round 2 layout, with the round 3 changes ----

  const desk = (data, ctx) => {
    const e = data.evaluation;
    return `
    ${header(data, ctx)}
    <main class="f-desk">
      <section class="f-compose" aria-labelledby="f-new">
        <div class="f-compose-top">
          <h2 id="f-new" class="f-eyebrow">Novo texto</h2>
          ${kindsRadio(data, e.textKind)}
        </div>
        <label class="sr-only" for="f-input">Texto em inglês</label>
        <textarea id="f-input" class="f-input" placeholder="Cole aqui um prompt, uma issue ou a descrição de um pull request…" rows="3"></textarea>
        <div class="f-compose-row">
          <label class="f-check"><input type="checkbox" /> <span>É treino</span> <em>não entra no Progresso</em></label>
          <button type="button" class="f-btn">Avaliar</button>
        </div>
      </section>

      <div class="f-spread">
        <article class="f-sheet" aria-labelledby="f-title">
          <div class="f-sheet-head">
            <div>
              <p class="f-eyebrow">${esc(e.textKind)} · ${esc(e.when)}</p>
              <h1 id="f-title" lang="en">${esc(e.title)}</h1>
              <p class="f-meta">${e.words} palavras em inglês · ${num(e.findingRate)} erros por 100 palavras · ${e.codeSpans} trecho de código fora da avaliação · Rubrica ${e.rubric}</p>
            </div>
            ${grade(e)}
          </div>
          <ol class="f-bands" aria-label="Faixas da nota">${bandList(data, e)}</ol>
          <p class="f-text" lang="en">${markedText(e, "f")}</p>
        </article>
        <aside class="f-margin" aria-labelledby="f-margin-title">
          <h2 id="f-margin-title" class="f-eyebrow">${e.findings.length} erros · ${e.suggestions.length} sugestão</h2>
          <ol>${noteList(e, "f")}</ol>
        </aside>
        <section class="f-corrected" aria-labelledby="f-corr">
          <h2 id="f-corr">Versão corrigida <button type="button" class="f-link">Copiar</button></h2>
          <p lang="en">${correctedText(e)}</p>
        </section>
      </div>
    </main>`;
  };

  const progress = (data, ctx) => {
    const p = data.progress;
    return `
    ${header(data, ctx)}
    <main class="f-report">
      <div class="f-report-head">
        <div>
          <p class="f-eyebrow">${esc(p.period)} · ${esc(p.seriesStart)} a ${esc(p.seriesEnd)}</p>
          <h1>Progresso</h1>
          <p class="f-hint">Só textos de trabalho entram aqui. O treino fica de fora.</p>
        </div>
        <div class="f-report-tools">${periods}${kindFilter(data)}</div>
      </div>
      ${figures(p)}
      <section class="f-chart-card" aria-labelledby="f-c1">
        <h2 id="f-c1">Taxa de erros, dia a dia</h2>
        <p class="f-hint">Erros por 100 palavras em cada dia com avaliações. Dias sem texto ficam em branco, sem ponto.</p>
        ${trend(p, 960, 240)}
      </section>
      <section class="f-chart-card" aria-labelledby="f-c2">${heatSection(p, "f-c2")}</section>
      <div class="f-two">
        <section aria-labelledby="f-c3">
          <h2 id="f-c3">Por tipo de texto</h2>
          <p class="f-hint">Erros por 100 palavras no período.</p>
          ${kindBars(p)}
        </section>
        <section aria-labelledby="f-c4">
          <h2 id="f-c4">Observações</h2>
          ${insights(p)}
        </section>
      </div>
    </main>`;
  };

  const academy = (data, ctx) => {
    const a = data.academy;
    return `
    ${header(data, ctx)}
    <main class="f-notebook">
      <section class="f-page f-page-left" aria-labelledby="f-today">
        <p class="f-eyebrow">Treino · sexta, 27 de novembro</p>
        <h1 id="f-today">Desafio de hoje</h1>
        <p class="f-prompt-title" lang="en">${esc(a.challenge.title)}</p>
        <p class="f-prompt" lang="en">${esc(a.challenge.prompt)}</p>
        <div class="f-lines" aria-hidden="true"></div>
        <div class="f-compose-row"><span class="f-hint">Foco: ${esc(a.challenge.focus.toLowerCase())} · ${esc(a.challenge.source)}</span><button type="button" class="f-btn">Começar a escrever</button></div>
        ${exercisesBox(a, ctx)}
      </section>

      <section class="f-page f-page-right" aria-labelledby="f-book">
        <p class="f-eyebrow">Caderno de erros</p>
        <h1 id="f-book">Para revisar</h1>
        <p class="f-hint">Escolhidos dos seus erros para revisar hoje.</p>
        <ul class="f-patterns">${toReview(a).map(patternItem).join("")}</ul>
        <a class="f-more" href="#">Abrir o caderno inteiro, com os ${a.patterns.length} padrões →</a>
        <p class="f-eyebrow f-gap">Outros treinos</p>
        ${otherModes(a)}
      </section>
    </main>`;
  };

  const practice = (data, ctx) => {
    const x = data.exercise;
    return `
    ${header(data, ctx)}
    <main class="f-worksheet">
      <article class="f-ws" aria-labelledby="f-ws-title">
        <div class="f-ws-main">
          ${exerciseTop(x)}
          <h1 id="f-ws-title">${esc(x.instruction)}</h1>
          ${sentence(x)}
          ${feedback(x, "f-fb-title")}
          ${nextStep(x, "f-ws-foot")}
        </div>
        <aside class="f-margin f-ws-margin" aria-label="O padrão nos seus textos">
          ${origin(x, "f-origin-title")}
          ${pattern(x, "f-pattern-title")}
          ${occurrences(x, "f-where-title")}
        </aside>
      </article>
    </main>`;
  };

  // ---- Wide layout: the open notebook fills the desk, now with a thin stitched binding instead
  // of the spiral. The left page holds the Learner's writing, the right page the corrections. ----
  const binding = `<div class="fw-binding" aria-hidden="true"></div>`;

  const deskWide = (data, ctx) => {
    const e = data.evaluation;
    return `
    ${header(data, ctx)}
    <main class="fw-spread">
      <section class="fw-page fw-left" aria-labelledby="fw-title">
        <p class="f-eyebrow">${esc(e.textKind)} · ${esc(e.when)}</p>
        <h1 id="fw-title" lang="en">${esc(e.title)}</h1>
        <p class="f-meta">${e.words} palavras em inglês · ${num(e.findingRate)} erros por 100 palavras · ${e.codeSpans} trecho de código fora da avaliação · Rubrica ${e.rubric}</p>
        <p class="f-text fw-text" lang="en" data-fold>${markedText(e, "fw")}</p>
        <section class="fw-compose" aria-labelledby="fw-new" data-fold>
          <div class="f-compose-top"><h2 id="fw-new" class="f-eyebrow">Novo texto</h2>${kindsRadio(data, e.textKind)}</div>
          <label class="sr-only" for="fw-input">Texto em inglês</label>
          <textarea id="fw-input" class="f-input" rows="2" placeholder="Cole aqui o próximo texto: um prompt, uma issue ou a descrição de um pull request…"></textarea>
          <div class="f-compose-row">
            <label class="f-check"><input type="checkbox" /> <span>É treino</span> <em>não entra no Progresso</em></label>
            <button type="button" class="f-btn">Avaliar</button>
          </div>
        </section>
      </section>
      ${binding}
      <section class="fw-page fw-right" aria-labelledby="fw-corr-title">
        <div class="fw-right-head">
          <div>
            <p class="f-eyebrow">${e.findings.length} erros · ${e.suggestions.length} sugestão</p>
            <h2 id="fw-corr-title" class="fw-h">Correções</h2>
            <ol class="f-bands" aria-label="Faixas da nota">${bandList(data, e)}</ol>
          </div>
          ${grade(e, true)}
        </div>
        <ol class="fw-notes" data-fold>${noteList(e, "fw")}</ol>
        <section class="fw-corrected" aria-labelledby="fw-corr">
          <h2 id="fw-corr">Versão corrigida <button type="button" class="f-link">Copiar</button></h2>
          <p lang="en">${correctedText(e)}</p>
        </section>
      </section>
    </main>`;
  };

  const progressWide = (data, ctx) => {
    const p = data.progress;
    return `
    ${header(data, ctx)}
    <main class="fw-spread fw-report">
      <section class="fw-page fw-left" aria-labelledby="fw-p-title">
        <div class="fw-report-head">
          <div>
            <p class="f-eyebrow">${esc(p.period)} · ${esc(p.seriesStart)} a ${esc(p.seriesEnd)}</p>
            <h1 id="fw-p-title">Progresso</h1>
            <p class="f-hint">Só textos de trabalho entram aqui. O treino fica de fora.</p>
          </div>
          <div class="fw-tools">${periods}${kindFilter(data)}</div>
        </div>
        ${figures(p)}
        <section class="fw-chart" aria-labelledby="fw-c1">
          <h2 id="fw-c1" class="fw-h2">Taxa de erros, dia a dia</h2>
          <p class="f-hint">Erros por 100 palavras em cada dia com avaliações. Dias sem texto ficam em branco, sem ponto.</p>
          ${trend(p, 760, 300)}
        </section>
      </section>
      ${binding}
      <section class="fw-page fw-right" aria-labelledby="fw-c2">
        <section class="fw-heat">${heatSection(p, "fw-c2", "fw-h2")}</section>
        <section class="fw-insights" aria-labelledby="fw-c3">
          <h2 id="fw-c3" class="fw-h2">Por tipo de texto</h2>
          <p class="f-hint">Erros por 100 palavras no período.</p>
          ${kindBars(p, " fw-kindbars")}
        </section>
        <section class="fw-insights" aria-labelledby="fw-c4">
          <h2 id="fw-c4" class="fw-h2">Observações</h2>
          ${insights(p)}
        </section>
      </section>
    </main>`;
  };

  const academyWide = (data, ctx) => {
    const a = data.academy;
    return `
    ${header(data, ctx)}
    <main class="fw-spread">
      <section class="fw-page fw-left" aria-labelledby="fw-today">
        <p class="f-eyebrow">Treino · sexta, 27 de novembro</p>
        <h1 id="fw-today">Desafio de hoje</h1>
        <p class="f-prompt-title" lang="en">${esc(a.challenge.title)}</p>
        <p class="f-prompt" lang="en">${esc(a.challenge.prompt)}</p>
        <label class="sr-only" for="fw-answer">Sua resposta em inglês</label>
        <textarea id="fw-answer" class="f-input fw-answer" rows="7" placeholder="Escreva aqui, em inglês. Os padrões da página ao lado são os que mais aparecem nos seus textos."></textarea>
        <div class="f-compose-row"><span class="f-hint">Foco: ${esc(a.challenge.focus.toLowerCase())} · ${esc(a.challenge.source)}</span><button type="button" class="f-btn">Avaliar</button></div>
      </section>
      ${binding}
      <section class="fw-page fw-right" aria-labelledby="fw-book">
        ${exercisesBox(a, ctx, " fw-box")}
        <p class="f-eyebrow f-gap">Caderno de erros</p>
        <h1 id="fw-book">Para revisar</h1>
        <p class="f-hint">Escolhidos dos seus erros para revisar hoje. Fique de olho neles enquanto escreve.</p>
        <ul class="f-patterns fw-patterns">${toReview(a).map(patternItem).join("")}</ul>
        <a class="f-more" href="#">Abrir o caderno inteiro, com os ${a.patterns.length} padrões →</a>
        <p class="f-eyebrow f-gap">Outros treinos</p>
        ${otherModes(a)}
      </section>
    </main>`;
  };

  const practiceWide = (data, ctx) => {
    const x = data.exercise;
    return `
    ${header(data, ctx)}
    <main class="fw-spread">
      <section class="fw-page fw-left fw-ws" aria-labelledby="fw-ws-title">
        ${exerciseTop(x)}
        <h1 id="fw-ws-title">${esc(x.instruction)}</h1>
        ${sentence(x)}
        ${feedback(x, "fw-fb-title")}
        ${nextStep(x, "fw-ws-foot")}
      </section>
      ${binding}
      <section class="fw-page fw-right" aria-labelledby="fw-mine">
        <p class="f-eyebrow">Anotações</p>
        <h2 id="fw-mine" class="fw-h">Nos seus textos</h2>
        ${origin(x, "fw-origin-title")}
        <div class="fw-cols">
          ${pattern(x, "fw-pattern-title")}
          ${occurrences(x, "fw-where-title")}
        </div>
        <section aria-labelledby="fw-round">
          <h2 id="fw-round" class="f-eyebrow f-gap">Nesta rodada</h2>
          <ol class="fw-round">${x.queue.map((q, i) => `<li class="${i < x.position - 1 ? "is-done" : i === x.position - 1 ? "is-on" : ""}"><span>${i + 1}</span>${esc(q)}${i < x.position - 1 ? penTick(true) : i === x.position - 1 ? penTick(false) : ""}</li>`).join("")}</ol>
        </section>
      </section>
    </main>`;
  };

  window.VARIANTS.F = {
    name: "Caderno revisto",
    tagline:
      "O caderno de A sem a espiral: serifa só nos títulos e no inglês, o exercício do Coach e a tabela do Console no papel quadriculado.",
    wide: true,
    render: (screen, data, ctx) =>
      (ctx.wide
        ? {
            desk: deskWide,
            progress: progressWide,
            academy: academyWide,
            practice: practiceWide,
          }
        : { desk, progress, academy, practice })[screen](data, ctx),
  };
})();
