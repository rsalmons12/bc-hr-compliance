// Initial orientation: each employee ticks off the agency's orientation topics and signs,
// then the trainer or manager countersigns. Topics = the default list for every agency
// (minus any the agency switched off) plus the agency's own topics.

async function loadOrientation(companyId, userId) {
  const [topics, exclusions, completions, signoff] = await Promise.all([
    q(sb.from('orientation_topics').select('*').eq('active', true).or(`company_id.is.null,company_id.eq.${companyId}`).order('position')),
    q(sb.from('orientation_topic_exclusions').select('topic_id').eq('company_id', companyId)),
    q(sb.from('orientation_completions').select('*').eq('user_id', userId)),
    q(sb.from('orientation_signoffs').select('*').eq('user_id', userId).maybeSingle()),
  ]);
  return { topics: applicableTopics(topics, exclusions), completions, signoff };
}

// Default topics first (in list order), then the agency's own; switched-off defaults left out.
function applicableTopics(topics, exclusions) {
  const off = new Set(exclusions.map((x) => x.topic_id));
  return topics
    .filter((t) => !off.has(t.id))
    .sort((a, b) => (a.company_id ? 1 : 0) - (b.company_id ? 1 : 0) || a.position - b.position);
}

const orientationDone = (o) => !!o.signoff;
const orientationComplete = (o) => !!(o.signoff && o.signoff.trainer_signed_at);

// ---------------------------------------------------------------------------
// Employee: onboarding step (also its own page in the menu)
// ---------------------------------------------------------------------------

STEP_VIEWS.orientation = (el, d, st) => {
  const o = d.orientation;
  const done = new Set(o.completions.map((c) => c.topic_id));
  const remaining = o.topics.filter((t) => !done.has(t.id)).length;
  const legalName = [d.emp?.legal_first_name, d.emp?.legal_middle_name, d.emp?.legal_last_name].filter(Boolean).join(' ');
  const signed = o.signoff;

  el.innerHTML = `
    <section class="card">
      <h2>Initial orientation ${signed ? badge('Signed', 'ok') : badge(`${o.topics.length - remaining} of ${o.topics.length} covered`, remaining ? 'warn' : 'ok')}</h2>
      <p class="muted small">Your trainer or manager will go through each topic with you. Tick each one once it has been covered.</p>
      <div class="progress"><span style="width:${o.topics.length ? Math.round(((o.topics.length - remaining) / o.topics.length) * 100) : 0}%"></span></div>
      <ul class="checklist">${o.topics.map((t) => `
        <li><label class="check"><input type="checkbox" data-topic="${t.id}" ${done.has(t.id) ? 'checked' : ''} ${signed ? 'disabled' : ''}>
          <span>${esc(t.title)}</span></label></li>`).join('')}</ul>
    </section>
    <section class="card">
      ${signed ? `
        <p class="signed">✓ Signed as <em>${esc(signed.employee_typed_name)}</em> on ${fmtDateTime(signed.employee_signed_at)}.</p>
        <p>${signed.trainer_signed_at ? `Countersigned by ${esc(signed.trainer_name)}${signed.trainer_title ? `, ${esc(signed.trainer_title)}` : ''} on ${fmtDate(signed.trainer_signed_at)}.`
          : 'Waiting for your trainer or manager to countersign.'}</p>`
      : remaining ? `<p class="muted">Tick all ${o.topics.length} topics, then sign here.</p>` : `
      <form id="sign-orientation" class="stack">
        <h2>Orientation acknowledgment</h2>
        ${input('Type your full legal name to sign *', 'typed_name', legalName, 'required minlength="2" autocomplete="name"')}
        <label class="check"><input type="checkbox" required> <span>I received orientation on every topic above and had the chance to ask questions.
          Typing my name is my electronic signature.</span></label>
        <button type="submit" class="btn">Sign orientation</button>
      </form>`}
    </section>
    <form id="cont">${stepActions('orientation', { continueLabel: 'Continue', disabled: !st.orientation })}</form>`;

  on(el, '[data-topic]', 'change', async (ev) => {
    const topicId = ev.target.dataset.topic;
    ev.target.disabled = true;
    try {
      if (ev.target.checked) await q(sb.from('orientation_completions').insert({ user_id: state.user.id, topic_id: topicId }));
      else await q(sb.from('orientation_completions').delete().eq('user_id', state.user.id).eq('topic_id', topicId));
      renderRoute();
    } catch (err) {
      toast(err.message, 'error');
      ev.target.checked = !ev.target.checked;
      ev.target.disabled = false;
    }
  });
  on(el, '#sign-orientation', 'submit', (ev) => {
    ev.preventDefault();
    const { typed_name } = formData(ev.target);
    busy(ev.target, async () => {
      await q(sb.from('orientation_signoffs').insert({ user_id: state.user.id, employee_typed_name: typed_name.trim() }));
      toast('Orientation signed.');
      renderRoute();
    });
  });
  on(el, '#cont', 'submit', (ev) => { ev.preventDefault(); goStep(nextStep('orientation')); });
};

VIEWS.myorientation = async (view) => {
  const d = await loadOnboarding();
  const st = stepStatus(d);
  view.innerHTML = `${pageHead('My orientation', 'Required for all employees. This also counts toward your onboarding.')}<div id="orientation"></div>`;
  const el = view.querySelector('#orientation');
  STEP_VIEWS.orientation(el, d, st);
  el.querySelector('#cont')?.remove();
};

// ---------------------------------------------------------------------------
// Employee file section (staff): progress and trainer countersignature
// ---------------------------------------------------------------------------

function orientationSectionHtml(o) {
  const done = new Set(o.completions.map((c) => c.topic_id));
  const covered = o.topics.filter((t) => done.has(t.id)).length;
  const s = o.signoff;
  return `
    <section class="card">
      <h2>Orientation ${orientationComplete(o) ? badge('Complete', 'ok') : badge('Required before approval', 'warn')}</h2>
      <p>${badge(`${covered} of ${o.topics.length} topics covered`, covered === o.topics.length ? 'ok' : 'warn')}
        ${s ? `· Employee signed as <em>${esc(s.employee_typed_name)}</em> ${fmtDateTime(s.employee_signed_at)}` : '· Employee has not signed yet'}</p>
      ${covered < o.topics.length ? `<details><summary class="link">Topics not yet covered</summary>
        <ul>${o.topics.filter((t) => !done.has(t.id)).map((t) => `<li>${esc(t.title)}</li>`).join('')}</ul></details>` : ''}
      ${s?.trainer_signed_at ? `<p>${badge('Countersigned', 'ok')} ${esc(s.trainer_name)}${s.trainer_title ? `, ${esc(s.trainer_title)}` : ''} · ${fmtDateTime(s.trainer_signed_at)}</p>`
        : s ? `
      <form id="orientation-countersign" class="stack">
        <h3>Trainer countersignature</h3>
        <div class="row">
          ${input('Trainer / manager name *', 'trainer_name', state.profile.full_name, 'required minlength="2"')}
          ${input('Title', 'trainer_title', '', 'placeholder="e.g. Clinical Supervisor"')}
        </div>
        <label class="check"><input type="checkbox" required> <span>I provided this orientation. Typing my name is my electronic signature.</span></label>
        <button type="submit" class="btn">Countersign orientation</button>
      </form>` : ''}
    </section>`;
}

function bindOrientationSection(view, p) {
  on(view, '#orientation-countersign', 'submit', (ev) => {
    ev.preventDefault();
    const f = nullify(formData(ev.target));
    busy(ev.target, async () => {
      await q(sb.from('orientation_signoffs').update({ trainer_name: f.trainer_name.trim(), trainer_title: f.trainer_title }).eq('user_id', p.id));
      toast('Orientation countersigned.');
      renderRoute();
    });
  });
}

// ---------------------------------------------------------------------------
// Staff page: topics for this agency and everyone's progress
// ---------------------------------------------------------------------------

VIEWS.orientation = async (view) => {
  if (needsCompany(view)) return;
  const c = state.companyId;
  const [topics, exclusions, people, completions, signoffs] = await Promise.all([
    q(sb.from('orientation_topics').select('*').or(`company_id.is.null,company_id.eq.${c}`).order('position')),
    q(sb.from('orientation_topic_exclusions').select('topic_id').eq('company_id', c)),
    q(sb.from('profiles').select('id, email, full_name, role').eq('company_id', c).neq('role', 'admin').order('full_name')),
    q(sb.from('orientation_completions').select('user_id, topic_id').eq('company_id', c)),
    q(sb.from('orientation_signoffs').select('*').eq('company_id', c)),
  ]);
  const off = new Set(exclusions.map((x) => x.topic_id));
  const applicable = applicableTopics(topics.filter((t) => t.active), exclusions);
  const defaults = topics.filter((t) => !t.company_id);
  const own = topics.filter((t) => t.company_id);

  view.innerHTML = `
    ${pageHead('Orientation', `${esc(companyName(c))} · ${applicable.length} topics every employee must complete.`)}
    <section class="card">
      <h2>Progress</h2>
      ${people.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Person</th><th>Topics covered</th><th>Employee signed</th><th>Trainer countersigned</th></tr></thead>
        <tbody>${people.map((p) => {
          const n = completions.filter((x) => x.user_id === p.id && applicable.some((t) => t.id === x.topic_id)).length;
          const s = signoffs.find((x) => x.user_id === p.id);
          return `<tr>
            <td><a href="#/employees/${p.id}"><strong>${esc(personName(p))}</strong></a></td>
            <td>${badge(`${n} of ${applicable.length}`, n >= applicable.length ? 'ok' : 'warn')}</td>
            <td>${s ? badge(fmtDate(s.employee_signed_at), 'ok') : '—'}</td>
            <td>${s?.trainer_signed_at ? badge(`${s.trainer_name}`, 'ok') : s ? `<a class="btn btn-sm" href="#/employees/${p.id}">Countersign</a>` : '—'}</td>
          </tr>`;
        }).join('')}</tbody></table></div>` : '<p class="muted">No people at this agency yet.</p>'}
    </section>
    <section class="card">
      <h2>Topics</h2>
      <p class="muted small">Untick a default topic to leave it out for this agency. ${isAdmin() ? 'Default topics apply to every agency.' : 'Default topics are set by BC HR &amp; Compliance.'}</p>
      <ul class="checklist">${defaults.map((t) => `
        <li><label class="check"><input type="checkbox" data-use-topic="${t.id}" ${off.has(t.id) ? '' : 'checked'}>
          <span>${esc(t.title)}</span></label></li>`).join('')}</ul>
      ${own.length ? `<h3>This agency's own topics</h3><ul class="list">${own.map((t) => `
        <li><span>${esc(t.title)}</span><button class="btn btn-sm btn-danger" data-delete-topic="${t.id}">Remove</button></li>`).join('')}</ul>` : ''}
      <form id="add-topic" class="inline-form">
        <input name="title" required placeholder="Add a topic for ${esc(companyName(c))}">
        <button type="submit" class="btn">Add topic</button>
      </form>
      ${isAdmin() ? `<form id="add-default-topic" class="inline-form" style="margin-top:10px">
        <input name="title" required placeholder="Add a default topic for every agency">
        <button type="submit" class="btn btn-ghost">Add default topic</button>
      </form>` : ''}
    </section>`;

  on(view, '[data-use-topic]', 'change', async (ev) => {
    const topicId = ev.target.dataset.useTopic;
    try {
      if (ev.target.checked) await q(sb.from('orientation_topic_exclusions').delete().eq('company_id', c).eq('topic_id', topicId));
      else await q(sb.from('orientation_topic_exclusions').insert({ company_id: c, topic_id: topicId }));
      renderRoute();
    } catch (err) {
      toast(err.message, 'error');
    }
  });
  on(view, '[data-delete-topic]', 'click', async (ev) => {
    if (!confirm('Remove this topic? Records of people who completed it are kept.')) return;
    try {
      await q(sb.from('orientation_topics').delete().eq('id', ev.currentTarget.dataset.deleteTopic));
      renderRoute();
    } catch (err) {
      toast(err.message, 'error');
    }
  });
  const addTopic = (formId, companyId) => on(view, formId, 'submit', (ev) => {
    ev.preventDefault();
    const title = ev.target.title.value.trim();
    busy(ev.target, async () => {
      const last = Math.max(0, ...topics.map((t) => t.position));
      await q(sb.from('orientation_topics').insert({ company_id: companyId, title, position: last + 1 }));
      toast('Topic added.');
      renderRoute();
    });
  });
  addTopic('#add-topic', c);
  addTopic('#add-default-topic', null);
};
