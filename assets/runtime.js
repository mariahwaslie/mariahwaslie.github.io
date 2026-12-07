/* Tiny renderer for the portfolio's interactive pages.
   Templates use {{holes}} and <sc-for list="{{items}}" as="x">…</sc-for>;
   a page defines `class Component extends DCLogic` with renderVals(). */
(function (root) {
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const get = (scope, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);

  function prepare(tpl) {
    return tpl.replace(/\sonClick="\{\{/g, ' data-dc-click="{{').replace(/\sonChange="\{\{/g, ' data-dc-change="{{');
  }

  function render(tpl, vals, handlers) {
    const fill = (str, scope) => str.replace(/\{\{\s*([\w.$]+)\s*\}\}/g, (_, p) => {
      const v = get(scope, p);
      if (typeof v === 'function') { handlers.push(v); return 'h' + (handlers.length - 1); }
      return v == null ? '' : esc(v);
    });
    const out = tpl.replace(/<sc-for\s+list="\{\{\s*([\w.]+)\s*\}\}"\s+as="(\w+)"[^>]*>([\s\S]*?)<\/sc-for>/g, (_, list, as, inner) => {
      const items = get(vals, list) || [];
      return items.map((it) => fill(inner, Object.assign({}, vals, { [as]: it }))).join('');
    });
    return fill(out, vals);
  }

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(patch) {
      this.state = Object.assign({}, this.state, typeof patch === 'function' ? patch(this.state) : patch);
      if (this._schedule) this._schedule();
    }
  }

  function mount(Comp, el, tpl, props) {
    tpl = prepare(tpl);
    const c = new Comp(props);
    let handlers = [], queued = false;
    const draw = () => {
      queued = false;
      handlers = [];
      const html = render(tpl, c.renderVals(), handlers);
      const next = document.createElement(el.tagName);
      next.id = el.id;
      next.innerHTML = html;
      if (root.morphdom) root.morphdom(el, next, {
        onBeforeElUpdated: (from, to) => {
          if (from.tagName === 'INPUT' && from === document.activeElement && from.type === 'range') { from.value = to.getAttribute('value'); }
          return !from.isEqualNode(to);
        }
      });
      else el.innerHTML = html;
    };
    c._schedule = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    const call = (attr) => (e) => {
      const t = e.target.closest && e.target.closest('[' + attr + ']');
      if (!t || !el.contains(t)) return;
      const f = handlers[parseInt(t.getAttribute(attr).slice(1), 10)];
      if (f) f(e);
    };
    el.addEventListener('click', call('data-dc-click'));
    el.addEventListener('input', call('data-dc-change'));
    draw();
    if (c.componentDidMount) c.componentDidMount();
    return c;
  }

  root.DCLogic = DCLogic;
  root.dcRender = render;
  root.dcPrepare = prepare;
  root.dcMount = mount;
  if (typeof module !== 'undefined') module.exports = { DCLogic, render, prepare };
})(typeof window !== 'undefined' ? window : globalThis);
