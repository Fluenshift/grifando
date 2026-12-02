// PROTOTYPE (#333), throwaway. Direction H, "Caderno grifado": a copy of F, Caderno revisto
// (Jhefferson's vote), with the three things Levy's vote for G asked for (2026-12-01):
// - G's mark: each correction written in red pen right above its error, between the ruled lines;
// - Novo texto first: on the wide Writing Desk, a strip above the open notebook, where F kept it
//   under the left page;
// - on the wide Progress, one wide sheet of graph paper laid out as G does, so the
//   category-by-day table runs the full width instead of half a page.
// Everything else is F's: the stitched binding, the serif for headings and English only, C's
// Exercise feedback, and the phone layout that lists the Errors before the corrected version.
// Mastery Level and Recall stay hidden. F keeps its own files.
(function () {
  const P = window.PROTO;
  const { esc, num, int, rich, segments } = P;

  // A loop drawn by hand around the grade: it overshoots where it started.
  const penLoop = `<svg class="h-loop" viewBox="0 0 120 120" aria-hidden="true"><path d="M70 9 C101 10 116 36 112 64 C108 95 80 114 52 110 C23 106 6 82 9 54 C12 27 35 9 63 11 C70 12 76 13 81 16"/></svg>`;
  const penTick = (ok) =>
    ok
      ? `<svg class="h-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13 C7 15 9 18 10 20 C13 13 17 8 21 4"/></svg>`
      : `<svg class="h-tick h-tick-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 C10 10 15 15 20 20 M19 4 C14 10 10 14 4 20"/></svg>`;

  const header = (data, ctx) => `
    <header class="h-top">
      <a class="h-mark" href="${ctx.href("desk")}"><span>Grifando</span></a>
      <nav class="h-nav" aria-label="Principal">
        ${data.nav
          .map((item) => {
            const live = ["desk", "progress", "academy"].includes(item.key);
            const on =
              item.key === ctx.screen ||
              (item.key === "academy" && ctx.screen === "practice");
            const cls = item.key === "settings" ? " h-nav-end" : "";
            return live
              ? `<a class="${on ? "is-on" : ""}${cls}" href="${ctx.href(item.key)}"${on ? ' aria-current="page"' : ""}>${item.label}</a>`
              : `<span class="is-off${cls}" title="Fora deste protótipo">${item.label}</span>`;
          })
          .join("")}
      </nav>
    </header>`;

  const kindsRadio = (data, chosen) =>
    `<div class="h-kinds" role="radiogroup" aria-label="Tipo de texto"><span class="h-kinds-label" aria-hidden="true">Tipo de texto</span>${data.textKinds.map((k) => `<button type="button" role="radio" aria-checked="${k === chosen}" class="${k === chosen ? "is-on" : ""}">${k}</button>`).join("")}</div>`;

  const bandList = (data, e) =>
    data.bands
      .map(
        (b) =>
          `<li class="${b.name === e.band ? "is-on" : ""}"><span>${b.from}–${b.to}</span> ${b.name}</li>`
      )
      .join("");

  const grade = (e, fold = false) =>
    `<div class="h-grade" role="img" aria-label="Nota ${e.score} de 100, faixa ${e.band}"${fold ? " data-fold" : ""}>${penLoop}<b>${e.score}</b><span>${e.band}</span></div>`;

  // The Writing Sample with its marks; `prefix` keeps the note ids of each layout apart. G's mark:
  // the correction is written in pen above the highlighted error. Screen readers get it from the
  // note the mark points to, so the pen stays hidden from them.
  const markedText = (e, prefix) =>
    segments(e, {
      code: (code) => `<code class="h-code">${esc(code)}</code>`,
      finding: (t, f) =>
        `<mark class="h-hl" data-link="f${f.n}" tabindex="0" aria-describedby="${prefix}-note-${f.n}">${esc(t)}<span class="h-over" aria-hidden="true">${esc(f.correction)}</span><sup>${f.n}</sup></mark>`,
      suggestion: (t, s) =>
        `<span class="h-sugg" data-link="s${s.n}" tabindex="0" aria-describedby="${prefix}-sugg-${s.n}">${esc(t)}<sup>s</sup></span>`,
    });

  const noteList = (e, prefix) =>
    e.findings
      .map(
        (f) => `
        <li class="h-note" id="${prefix}-note-${f.n}" data-link="f${f.n}">
          <div class="h-note-head"><span class="h-num" aria-label="Erro ${f.n}">${f.n}</span><s lang="en">${esc(f.original)}</s> <span class="h-pen" lang="en">${esc(f.correction)}</span></div>
          <p>${rich(f.explanation)}</p>
          <div class="h-tags"><span>${esc(f.category)}</span><span class="h-sev h-sev-${f.severity.toLowerCase()}">${f.severity}</span>${f.l1 ? `<span class="h-l1">Vem do português</span>` : ""}</div>
        </li>`
      )
      .join("") +
    e.suggestions
      .map(
        (s) => `
        <li class="h-note h-note-sugg" id="${prefix}-sugg-${s.n}" data-link="s${s.n}">
          <div class="h-note-head"><span class="h-num h-num-s" aria-label="Sugestão">s</span><span class="h-blue" lang="en">${esc(s.alternative)}</span></div>
          <p>${rich(s.why)}</p>
          <div class="h-tags"><span>Sugestão, não é erro</span></div>
        </li>`
      )
      .join("");

  const correctedText = (e) =>
    P.corrected(e.corrected, (c) => `<code class="h-code">${esc(c)}</code>`);

  // ---- Progress parts ----

  const periods = `<div class="h-periods" role="radiogroup" aria-label="Período">${["7 dias", "30 dias", "Tudo"].map((x) => `<button type="button" role="radio" aria-checked="${x === "30 dias"}" class="${x === "30 dias" ? "is-on" : ""}">${x}</button>`).join("")}</div>`;
  const kindFilter = (data) =>
    `<label class="h-filter"><span>Tipo de texto</span><select><option>Todos</option>${data.textKinds.map((k) => `<option>${k}</option>`).join("")}</select></label>`;

  const figures = (p) => `
    <section class="h-figures" aria-label="Resumo do período">
      <div class="h-figure h-figure-main"><b>${num(p.findingRate)}</b><span>erros por 100 palavras em inglês</span><em>Medida principal · ${p.findings} erros em ${int(p.words)} palavras</em></div>
      <div class="h-figure"><b>${p.evaluations}</b><span>avaliações</span></div>
      <div class="h-figure"><b>${int(p.words)}</b><span>palavras em inglês</span></div>
      <div class="h-figure"><b>${p.averageScore}</b><span>nota média</span><em>Secundária</em></div>
    </section>`;

  const trend = (p, width, height) =>
    `<div class="h-graph">${P.lineChart(p.series, { width, height, labels: [p.seriesStart, p.seriesEnd], days: p.days, className: "h-lc", dot: 4.2, label: `Taxa de erros por dia. ${P.rateSummary(p)}` })}</div>
    <p class="h-summary">${P.rateSummary(p)}</p>
    <details class="h-data"><summary>Ver os dados em tabela</summary>${P.rateTable(p)}</details>`;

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
            .join("")}<td class="h-heat-total">${c.count}</td></tr>`
      )
      .join("");
    return `<div class="h-heat-paper"><table class="h-heat">
      <caption class="sr-only">Erros por categoria em cada dia, de ${esc(p.seriesStart)} a ${esc(p.seriesEnd)}. Os dias sem avaliação ficam vazios.</caption>
      <thead><tr><th scope="col">Categoria</th>${head}<th scope="col" class="h-heat-total">Total</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
  };

  const heatSection = (p, id, headingClass = "") => `
    <h2 id="${id}"${headingClass ? ` class="${headingClass}"` : ""}>Categorias de erro por dia</h2>
    <p class="h-hint">Cada quadrado é um dia: quanto mais forte o marca-texto, mais erros. Os dias sem avaliação ficam hachurados.</p>
    ${heat(p)}
    <p class="h-summary">${esc(P.categorySummary(p))}</p>`;

  const kindBars = (p, extra = "") => {
    const kmax = Math.max(...p.byKind.map((k) => k.rate));
    return `<ul class="h-kindbars${extra}">
      ${p.byKind.map((k) => `<li><span class="h-kind-name">${k.kind}</span><span class="h-bar" aria-hidden="true"><i style="width:${((k.rate / kmax) * 100).toFixed(1)}%"></i></span><b>${num(k.rate)}</b><em>${k.evaluations} avaliações${k.few ? " · poucos dados" : ""}</em></li>`).join("")}
    </ul>
    <details class="h-data"><summary>Ver os dados em tabela</summary>${P.kindTable(p)}</details>`;
  };

  const insights = (p) =>
    `<ol class="h-insights">${p.insights.map((i) => `<li>${rich(i.text)} <a href="#" class="h-ev">Ver os erros →</a></li>`).join("")}</ol>`;

  // ---- Academy parts ----

  // A Mistake Pattern to review: its example corrected in pen, and how often it came back. No
  // Mastery Level: the redesign hides it for now.
  const patternItem = (p) => `
            <li>
              <div class="h-pattern-ex" lang="en"><s>${esc(p.example[0])}</s> <span class="h-pen">${esc(p.example[1])}</span></div>
              <div class="h-pattern-meta">${esc(p.category)}${p.l1 ? " · vem do português" : ""} · última vez ${esc(p.last)}</div>
              <span class="h-count">${p.occurrences}<span aria-hidden="true">×</span><span class="sr-only"> vezes nos seus textos</span></span>
            </li>`;

  // Recall still picks what to review first; the screen does not say so (#333, 2026-12-01).
  const toReview = (a) => [...a.patterns].sort((x, y) => x.recall - y.recall).slice(0, 3);

  const otherModes = (a) => `
        <ul class="h-toc">
          ${a.modes
            .filter((m) => m.key !== "exercises")
            .map((m) => `<li><a href="#">${esc(m.name)}</a><i aria-hidden="true"></i><em>${esc(m.detail)}</em></li>`)
            .join("")}
        </ul>`;

  const exercisesBox = (a, ctx, extra = "") => `
        <div class="h-box${extra}">
          <div>
            <h2>Exercícios</h2>
            <p>${a.exercises.ready} prontos, feitos dos seus erros. Você já fez ${a.exercises.done}.</p>
          </div>
          <a class="h-btn" href="${ctx.href("practice")}">Continuar</a>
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
        <div class="h-ws-top">
          <p class="h-eyebrow">Treino · exercício ${x.position} de ${x.total} · ${esc(x.type)}</p>
          <ol class="h-ws-marks" aria-label="Exercícios desta rodada">${roundMarks(x)}</ol>
        </div>`;

  // The Learner's answer struck through in the blank, the right one written above it in pen.
  const sentence = (x) =>
    `<p class="h-ws-sentence" lang="en">${esc(x.before)} <span class="h-blank"><span class="sr-only" lang="pt-BR">Sua resposta, errada:</span><s class="h-student">${esc(x.answer)}</s><span class="h-pen h-fix">${esc(x.expected)}</span></span> ${esc(x.after)}</p>`;

  // C's feedback after an Attempt: the verdict, the right sentence and the explanation together,
  // right under the Exercise.
  const feedback = (x, id) => `
        <section class="h-feedback" role="status" aria-labelledby="${id}">
          <div class="h-fb-head">${penTick(false)}<div><h2 id="${id}">Quase! A resposta certa é <span class="h-pen" lang="en">${esc(x.expected)}</span>.</h2><p class="h-full" lang="en">${esc(x.before)} <b>${esc(x.expected)}</b> ${esc(x.after)}</p></div></div>
          <div class="h-fb-note">
            <p class="h-why">${rich(x.rule)}</p>
            <p class="h-why">${rich(x.tip)}</p>
            <div class="h-tags"><span class="h-l1">Vem do português</span><span>${esc(x.pattern.category)}</span></div>
          </div>
        </section>`;

  // C's personal side of the lesson: the Learner's own sentence, the pattern, and where it
  // appeared before in the Learner's texts.
  const origin = (x, id) => `
        <section class="h-origin" aria-labelledby="${id}">
          <h2 id="${id}" class="h-eyebrow">${esc(x.origin.where)}</h2>
          <blockquote lang="en">${esc(x.origin.before)}<mark class="h-hl">${esc(x.origin.wrong)}</mark> <span class="h-pen">${esc(x.origin.right)}</span>${esc(x.origin.after)}</blockquote>
        </section>`;
  const pattern = (x, id) => `
          <section class="h-pattern" aria-labelledby="${id}">
            <h2 id="${id}" class="h-eyebrow">O padrão</h2>
            <p class="h-pattern-ex" lang="en"><s>${esc(x.pattern.from)}</s> <span class="h-pen">${esc(x.pattern.to)}</span></p>
            <p class="h-hint">${esc(x.pattern.category)}${x.pattern.l1 ? " · vem do português" : ""} · ${x.pattern.occurrences} vezes nos seus textos</p>
          </section>`;
  const occurrences = (x, id) => `
          <section class="h-where" aria-labelledby="${id}">
            <h2 id="${id}" class="h-eyebrow">Onde ele apareceu</h2>
            <ul class="hw-occ">${x.history.map((h) => `<li><span lang="en">${esc(h.text)}</span><em>${esc(h.where)} · ${esc(h.when)}</em></li>`).join("")}</ul>
          </section>`;
  const nextStep = (x, cls) =>
    `<div class="${cls}"><span class="h-hint">Próximo: ${esc(x.next.toLowerCase())}</span><button type="button" class="h-btn">Continuar</button></div>`;

  // ---- Default layout: A's round 2 layout, with the round 3 changes ----

  const desk = (data, ctx) => {
    const e = data.evaluation;
    return `
    ${header(data, ctx)}
    <main class="h-desk">
      <section class="h-compose" aria-labelledby="h-new">
        <div class="h-compose-top">
          <h2 id="h-new" class="h-eyebrow">Novo texto</h2>
          ${kindsRadio(data, e.textKind)}
        </div>
        <label class="sr-only" for="h-input">Texto em inglês</label>
        <textarea id="h-input" class="h-input" placeholder="Cole aqui um prompt, uma issue ou a descrição de um pull request…" rows="3"></textarea>
        <div class="h-compose-row">
          <label class="h-check"><input type="checkbox" /> <span>É treino</span> <em>não entra no Progresso</em></label>
          <button type="button" class="h-btn">Avaliar</button>
        </div>
      </section>

      <div class="h-spread">
        <article class="h-sheet" aria-labelledby="h-title">
          <div class="h-sheet-head">
            <div>
              <p class="h-eyebrow">${esc(e.textKind)} · ${esc(e.when)}</p>
              <h1 id="h-title" lang="en">${esc(e.title)}</h1>
              <p class="h-meta">${e.words} palavras em inglês · ${num(e.findingRate)} erros por 100 palavras · ${e.codeSpans} trecho de código fora da avaliação · Rubrica ${e.rubric}</p>
            </div>
            ${grade(e)}
          </div>
          <ol class="h-bands" aria-label="Faixas da nota">${bandList(data, e)}</ol>
          <p class="h-text" lang="en">${markedText(e, "h")}</p>
        </article>
        <aside class="h-margin" aria-labelledby="h-margin-title">
          <h2 id="h-margin-title" class="h-eyebrow">${e.findings.length} erros · ${e.suggestions.length} sugestão</h2>
          <ol>${noteList(e, "h")}</ol>
        </aside>
        <section class="h-corrected" aria-labelledby="h-corr">
          <h2 id="h-corr">Versão corrigida <button type="button" class="h-link">Copiar</button></h2>
          <p lang="en">${correctedText(e)}</p>
        </section>
      </div>
    </main>`;
  };

  const progress = (data, ctx) => {
    const p = data.progress;
    return `
    ${header(data, ctx)}
    <main class="h-report">
      <div class="h-report-head">
        <div>
          <p class="h-eyebrow">${esc(p.period)} · ${esc(p.seriesStart)} a ${esc(p.seriesEnd)}</p>
          <h1>Progresso</h1>
          <p class="h-hint">Só textos de trabalho entram aqui. O treino fica de fora.</p>
        </div>
        <div class="h-report-tools">${periods}${kindFilter(data)}</div>
      </div>
      ${figures(p)}
      <section class="h-chart-card" aria-labelledby="h-c1">
        <h2 id="h-c1">Taxa de erros, dia a dia</h2>
        <p class="h-hint">Erros por 100 palavras em cada dia com avaliações. Dias sem texto ficam em branco, sem ponto.</p>
        ${trend(p, 960, 240)}
      </section>
      <section class="h-chart-card" aria-labelledby="h-c2">${heatSection(p, "h-c2")}</section>
      <div class="h-two">
        <section aria-labelledby="h-c3">
          <h2 id="h-c3">Por tipo de texto</h2>
          <p class="h-hint">Erros por 100 palavras no período.</p>
          ${kindBars(p)}
        </section>
        <section aria-labelledby="h-c4">
          <h2 id="h-c4">Observações</h2>
          ${insights(p)}
        </section>
      </div>
    </main>`;
  };

  const academy = (data, ctx) => {
    const a = data.academy;
    return `
    ${header(data, ctx)}
    <main class="h-notebook">
      <section class="h-page h-page-left" aria-labelledby="h-today">
        <p class="h-eyebrow">Treino · sexta, 27 de novembro</p>
        <h1 id="h-today">Desafio de hoje</h1>
        <p class="h-prompt-title" lang="en">${esc(a.challenge.title)}</p>
        <p class="h-prompt" lang="en">${esc(a.challenge.prompt)}</p>
        <div class="h-lines" aria-hidden="true"></div>
        <div class="h-compose-row"><span class="h-hint">Foco: ${esc(a.challenge.focus.toLowerCase())} · ${esc(a.challenge.source)}</span><button type="button" class="h-btn">Começar a escrever</button></div>
        ${exercisesBox(a, ctx)}
      </section>

      <section class="h-page h-page-right" aria-labelledby="h-book">
        <p class="h-eyebrow">Caderno de erros</p>
        <h1 id="h-book">Para revisar</h1>
        <p class="h-hint">Escolhidos dos seus erros para revisar hoje.</p>
        <ul class="h-patterns">${toReview(a).map(patternItem).join("")}</ul>
        <a class="h-more" href="#">Abrir o caderno inteiro, com os ${a.patterns.length} padrões →</a>
        <p class="h-eyebrow h-gap">Outros treinos</p>
        ${otherModes(a)}
      </section>
    </main>`;
  };

  const practice = (data, ctx) => {
    const x = data.exercise;
    return `
    ${header(data, ctx)}
    <main class="h-worksheet">
      <article class="h-ws" aria-labelledby="h-ws-title">
        <div class="h-ws-main">
          ${exerciseTop(x)}
          <h1 id="h-ws-title">${esc(x.instruction)}</h1>
          ${sentence(x)}
          ${feedback(x, "h-fb-title")}
          ${nextStep(x, "h-ws-foot")}
        </div>
        <aside class="h-margin h-ws-margin" aria-label="O padrão nos seus textos">
          ${origin(x, "h-origin-title")}
          ${pattern(x, "h-pattern-title")}
          ${occurrences(x, "h-where-title")}
        </aside>
      </article>
    </main>`;
  };

  // ---- Wide layout: the open notebook fills the desk, now with a thin stitched binding instead
  // of the spiral. The left page holds the Learner's writing, the right page the corrections. ----
  const binding = `<div class="hw-binding" aria-hidden="true"></div>`;

  // H: Novo texto comes first, on a strip of paper above the open notebook; the notebook below
  // keeps F's two pages, the Learner's text on the left and the corrections on the right.
  const deskWide = (data, ctx) => {
    const e = data.evaluation;
    return `
    ${header(data, ctx)}
    <main class="hw-desk">
      <section class="hw-compose" aria-labelledby="hw-new" data-fold>
        <h2 id="hw-new" class="h-eyebrow">Novo texto</h2>
        ${kindsRadio(data, e.textKind)}
        <label class="sr-only" for="hw-input">Texto em inglês</label>
        <textarea id="hw-input" class="h-input" rows="1" placeholder="Cole aqui o próximo texto em inglês…"></textarea>
        <label class="h-check"><input type="checkbox" /> <span>É treino</span> <em>não entra no Progresso</em></label>
        <button type="button" class="h-btn">Avaliar</button>
      </section>
      <div class="hw-spread">
        <section class="hw-page hw-left" aria-labelledby="hw-title">
          <p class="h-eyebrow">${esc(e.textKind)} · ${esc(e.when)}</p>
          <h1 id="hw-title" lang="en">${esc(e.title)}</h1>
          <p class="h-meta">${e.words} palavras em inglês · ${num(e.findingRate)} erros por 100 palavras · ${e.codeSpans} trecho de código fora da avaliação · Rubrica ${e.rubric}</p>
          <p class="h-text hw-text" lang="en" data-fold>${markedText(e, "hw")}</p>
        </section>
        ${binding}
        <section class="hw-page hw-right" aria-labelledby="hw-corr-title">
          <div class="hw-right-head">
            <div>
              <p class="h-eyebrow">${e.findings.length} erros · ${e.suggestions.length} sugestão</p>
              <h2 id="hw-corr-title" class="hw-h">Correções</h2>
              <ol class="h-bands" aria-label="Faixas da nota">${bandList(data, e)}</ol>
            </div>
            ${grade(e, true)}
          </div>
          <ol class="hw-notes" data-fold>${noteList(e, "hw")}</ol>
          <section class="hw-corrected" aria-labelledby="hw-corr">
            <h2 id="hw-corr">Versão corrigida <button type="button" class="h-link">Copiar</button></h2>
            <p lang="en">${correctedText(e)}</p>
          </section>
        </section>
      </div>
    </main>`;
  };

  // H: Progress on one wide sheet, laid out as G does: the figures in a row, the trend beside the
  // Text Kinds, then the category-by-day table across the whole sheet, with full-size squares.
  const progressWide = (data, ctx) => {
    const p = data.progress;
    return `
    ${header(data, ctx)}
    <main class="hw-sheet" aria-labelledby="hw-p-title">
      <div class="h-report-head">
        <div>
          <p class="h-eyebrow">${esc(p.period)} · ${esc(p.seriesStart)} a ${esc(p.seriesEnd)}</p>
          <h1 id="hw-p-title">Progresso</h1>
          <p class="h-hint">Só textos de trabalho entram aqui. O treino fica de fora.</p>
        </div>
        <div class="h-report-tools">${periods}${kindFilter(data)}</div>
      </div>
      ${figures(p)}
      <div class="hw-row">
        <section class="hw-chart" aria-labelledby="hw-c1">
          <h2 id="hw-c1" class="hw-h2">Taxa de erros, dia a dia</h2>
          <p class="h-hint">Erros por 100 palavras em cada dia com avaliações. Dias sem texto ficam em branco, sem ponto.</p>
          ${trend(p, 900, 270)}
        </section>
        <section class="hw-kinds" aria-labelledby="hw-c3">
          <h2 id="hw-c3" class="hw-h2">Por tipo de texto</h2>
          <p class="h-hint">Erros por 100 palavras no período.</p>
          ${kindBars(p)}
        </section>
      </div>
      <section class="hw-heat" aria-labelledby="hw-c2">${heatSection(p, "hw-c2", "hw-h2")}</section>
      <section class="hw-insights" aria-labelledby="hw-c4">
        <h2 id="hw-c4" class="hw-h2">Observações</h2>
        ${insights(p)}
      </section>
    </main>`;
  };

  const academyWide = (data, ctx) => {
    const a = data.academy;
    return `
    ${header(data, ctx)}
    <main class="hw-spread">
      <section class="hw-page hw-left" aria-labelledby="hw-today">
        <p class="h-eyebrow">Treino · sexta, 27 de novembro</p>
        <h1 id="hw-today">Desafio de hoje</h1>
        <p class="h-prompt-title" lang="en">${esc(a.challenge.title)}</p>
        <p class="h-prompt" lang="en">${esc(a.challenge.prompt)}</p>
        <label class="sr-only" for="hw-answer">Sua resposta em inglês</label>
        <textarea id="hw-answer" class="h-input hw-answer" rows="7" placeholder="Escreva aqui, em inglês. Os padrões da página ao lado são os que mais aparecem nos seus textos."></textarea>
        <div class="h-compose-row"><span class="h-hint">Foco: ${esc(a.challenge.focus.toLowerCase())} · ${esc(a.challenge.source)}</span><button type="button" class="h-btn">Avaliar</button></div>
      </section>
      ${binding}
      <section class="hw-page hw-right" aria-labelledby="hw-book">
        ${exercisesBox(a, ctx, " hw-box")}
        <p class="h-eyebrow h-gap">Caderno de erros</p>
        <h1 id="hw-book">Para revisar</h1>
        <p class="h-hint">Escolhidos dos seus erros para revisar hoje. Fique de olho neles enquanto escreve.</p>
        <ul class="h-patterns hw-patterns">${toReview(a).map(patternItem).join("")}</ul>
        <a class="h-more" href="#">Abrir o caderno inteiro, com os ${a.patterns.length} padrões →</a>
        <p class="h-eyebrow h-gap">Outros treinos</p>
        ${otherModes(a)}
      </section>
    </main>`;
  };

  const practiceWide = (data, ctx) => {
    const x = data.exercise;
    return `
    ${header(data, ctx)}
    <main class="hw-spread">
      <section class="hw-page hw-left hw-ws" aria-labelledby="hw-ws-title">
        ${exerciseTop(x)}
        <h1 id="hw-ws-title">${esc(x.instruction)}</h1>
        ${sentence(x)}
        ${feedback(x, "hw-fb-title")}
        ${nextStep(x, "hw-ws-foot")}
      </section>
      ${binding}
      <section class="hw-page hw-right" aria-labelledby="hw-mine">
        <p class="h-eyebrow">Anotações</p>
        <h2 id="hw-mine" class="hw-h">Nos seus textos</h2>
        ${origin(x, "hw-origin-title")}
        <div class="hw-cols">
          ${pattern(x, "hw-pattern-title")}
          ${occurrences(x, "hw-where-title")}
        </div>
        <section aria-labelledby="hw-round">
          <h2 id="hw-round" class="h-eyebrow h-gap">Nesta rodada</h2>
          <ol class="hw-round">${x.queue.map((q, i) => `<li class="${i < x.position - 1 ? "is-done" : i === x.position - 1 ? "is-on" : ""}"><span>${i + 1}</span>${esc(q)}${i < x.position - 1 ? penTick(true) : i === x.position - 1 ? penTick(false) : ""}</li>`).join("")}</ol>
        </section>
      </section>
    </main>`;
  };

  window.VARIANTS.H = {
    name: "Caderno grifado",
    tagline:
      "O caderno do F com o que o Levy pediu no G: a correção escrita acima do erro, o Novo texto em cima e a tabela do Progresso na largura toda.",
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
