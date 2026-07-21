import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import markerIconRetina from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { sampleAssets, sampleStats, STATUSES, CATEGORIES, SCHEMES, BLOCKS } from './data/roads.js';

const statusColor = (key) => STATUSES.find((s) => s.key === key)?.color ?? '#898781';
const RANK = { DC: 4, RCD: 3, BlockOfficer: 2, Surveyor: 1, Admin: 0 };
const ROLE_LABEL = { DC: 'District Collector', RCD: 'Executive Engineer, RCD', BlockOfficer: 'Block Officer', Surveyor: 'Field Surveyor', Admin: 'System Administrator' };

const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatCost = (lakh) => lakh >= 100 ? `₹${(lakh / 100).toLocaleString('en-IN', { maximumFractionDigits: 1 })} Cr` : `₹${lakh.toLocaleString('en-IN')} L`;

const FALLBACK = { assets: sampleAssets, stats: sampleStats, live: false };

const PAGES = [
  ['home', 'Home'],
  ['about', 'About the Mission'],
  ['map', 'Project Map'],
  ['projects', 'Track Projects'],
  ['dashboard', 'Dashboard'],
  ['reports', 'Reports'],
  ['gallery', 'Gallery'],
  ['updates', 'Updates']
];
const PAGE_TITLES = Object.fromEntries(PAGES);

function useRoute() {
  const parse = () => window.location.hash.replace(/^#\/?/, '') || 'home';
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const onHash = () => { setRoute(parse()); window.scrollTo({ top: 0 }); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => {
    const title = route === 'login' ? 'Official Login' : (PAGE_TITLES[route] ?? 'Home');
    document.title = `${title} · Mission Road Geo-Tagging, Pakur`;
  }, [route]);
  return route;
}

export default function App() {
  const route = useRoute();
  const [data, setData] = useState(FALLBACK);
  const [auth, setAuth] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pakur-auth')) ?? null; } catch { return null; }
  });

  const refresh = useCallback(async () => {
    try {
      const [assetsRes, statsRes] = await Promise.all([fetch('/api/assets'), fetch('/api/stats')]);
      if (!assetsRes.ok || !statsRes.ok) throw new Error('API error');
      setData({ assets: await assetsRes.json(), stats: await statsRes.json(), live: true });
    } catch {
      setData(FALLBACK);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const login = (session) => { setAuth(session); localStorage.setItem('pakur-auth', JSON.stringify(session)); };
  const logout = () => { setAuth(null); localStorage.removeItem('pakur-auth'); };

  const page = (() => {
    switch (route) {
      case 'about': return <AboutPage />;
      case 'map': return <PageShell kicker="INTERACTIVE PROJECT MAP" title="Every road project in Pakur, on one map"><RoadMapSection assets={data.assets} /></PageShell>;
      case 'projects': return <ProjectTracker assets={data.assets} live={data.live} />;
      case 'dashboard': return <><StatsBand stats={data.stats} standalone /><Dashboard stats={data.stats} /></>;
      case 'reports': return <Reports stats={data.stats} />;
      case 'gallery': return <GalleryPage live={data.live} />;
      case 'updates': return <UpdatesPage />;
      case 'add-project': return <AddProjectPage auth={auth} onChanged={refresh} onAuthExpired={logout} />;
      case 'login': return auth
        ? <Desk auth={auth} assets={data.assets} onChanged={refresh} onLogout={logout} onAuthExpired={logout} />
        : <LoginPanel live={data.live} onLogin={login} />;
      default: return <HomePage stats={data.stats} />;
    }
  })();

  return <>
    <TopStrip />
    <Header route={route} auth={auth} />
    {!data.live && <div className="offline-note">Backend not reachable — showing built-in sample data. Start it with: <code>cd server</code> then <code>npm start</code></div>}
    <main>{page}</main>
    <Footer />
  </>;
}

function TopStrip() {
  return <div className="govt-strip">
    <div className="container d-flex justify-content-between">
      <span>झारखंड सरकार | Government of Jharkhand</span>
      <span className="d-none d-sm-inline">District Administration, Pakur</span>
    </div>
  </div>;
}

function Header({ route, auth }) {
  return <header>
    <div className="container d-flex align-items-center justify-content-between flex-wrap gap-2 py-3">
      <a className="brand" href="#/home">
        <span className="brand-emblem" aria-hidden="true">◉</span>
        <span>
          <strong>Mission Road Geo-Tagging</strong>
          <small>Road Construction Works · Pakur District</small>
        </span>
      </a>
      <div className="header-badges d-none d-md-flex">
        <span className="badge-chip">डिजिटल इंडिया</span>
        <span className="badge-chip alt">पथ निर्माण विभाग</span>
      </div>
    </div>
    <nav className="portal-nav">
      <div className="container d-flex align-items-center flex-wrap">
        {PAGES.map(([key, label]) => <a key={key} href={`#/${key}`} className={route === key ? 'active' : ''}>{label}</a>)}
        <a href="#/login" className={`nav-login ms-auto ${route === 'login' ? 'active' : ''}`}>{auth ? 'My Desk' : 'Official Login'}</a>
      </div>
    </nav>
    <div className="tricolor-bar" aria-hidden="true"><span /><span /><span /></div>
  </header>;
}

function PageShell({ kicker, title, children }) {
  return <section className="section-space soft-bg page-top">
    <div className="container">
      <p className="section-kicker">{kicker}</p>
      <h2 className="mb-4">{title}</h2>
      {children}
    </div>
  </section>;
}

/* ---------------- Home ---------------- */

function HomePage({ stats }) {
  return <>
    <Hero stats={stats} />
    <StatsBand stats={stats} />
    <MissionPhases />
    <section className="section-space soft-bg">
      <div className="container">
        <div className="section-heading">
          <div>
            <p className="section-kicker">LATEST UPDATES</p>
            <h2>From the district</h2>
          </div>
          <a className="btn btn-outline-navy" href="#/updates">All updates</a>
        </div>
        <UpdateCards />
      </div>
    </section>
  </>;
}

function Hero({ stats }) {
  const pct = stats.km ? Math.min(100, Math.round((stats.completedKm / stats.km) * 100)) : 0;
  return <section className="hero-section">
    <div className="container py-5">
      <div className="row align-items-center g-4">
        <div className="col-lg-7">
          <p className="eyebrow">पथ निर्माण विभाग | ROAD CONSTRUCTION MONITORING</p>
          <h1>Every road and bridge,<br /><span>geo-tagged and tracked.</span></h1>
          <p className="hero-copy">Following the Hon'ble Chief Minister's directive to geo-tag all roads, bridges, culverts and flyovers, this portal maps every road construction project in Pakur district — with live status from sanction to completion.</p>
          <div className="d-flex flex-wrap gap-3">
            <a href="#/map" className="btn btn-saffron btn-lg px-4">Explore Project Map</a>
            <a href="#/projects" className="btn btn-outline-light btn-lg px-4">Track a Project</a>
          </div>
        </div>
        <div className="col-lg-5">
          <div className="hero-card">
            <small className="hero-kicker">MISSION AT A GLANCE</small>
            <div className="hero-fact"><span>CM's Directive</span><strong>{stats.directiveDate}</strong></div>
            <div className="hero-fact"><span>Scope</span><strong>Roads · Bridges · Culverts · Flyovers</strong></div>
            <div className="hero-fact"><span>Coverage</span><strong>{stats.blocks} Blocks · {stats.panchayats} Gram Panchayats</strong></div>
            <div className="coverage-bar"><span style={{ width: `${pct}%` }} /></div>
            <p className="mb-0 small hero-note">{pct}% of mapped road length completed ({stats.completedKm} of {stats.km} km)</p>
          </div>
        </div>
      </div>
    </div>
  </section>;
}

function useCountUp(target, duration = 1400) {
  const [value, setValue] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min((now - start) / duration, 1);
        setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    observer.observe(el);
    return () => { observer.disconnect(); cancelAnimationFrame(raf); };
  }, [target, duration]);
  return [ref, value];
}

function Counter({ target, label, sub }) {
  const [ref, value] = useCountUp(Math.round(target));
  return <div className="col-6 col-lg-3" ref={ref}>
    <div className="stat-item">
      <strong>{value.toLocaleString('en-IN')}</strong>
      <span>{label}</span>
      {sub && <small>{sub}</small>}
    </div>
  </div>;
}

function StatsBand({ stats, standalone = false }) {
  return <section className={standalone ? 'quick-stats standalone page-top' : 'quick-stats'}>
    <div className="container">
      <div className="row g-0">
        <Counter target={stats.projects} label="Projects Geo-Tagged" sub="roads, bridges, culverts, flyovers" />
        <Counter target={stats.km} label="Kilometres Mapped" sub={`worth ${formatCost(stats.costCr * 100)}`} />
        <Counter target={stats.underConstruction} label="Under Construction" sub="monitored for timely delivery" />
        <Counter target={stats.completed} label="Completed Projects" sub={`${stats.completedKm} km delivered`} />
      </div>
    </div>
  </section>;
}

function MissionPhases() {
  const phases = [
    { n: '01', title: 'Geo-Tag at Sanction', text: 'Every sanctioned road, bridge, culvert and flyover is mapped with its alignment and DPR details before work begins.' },
    { n: '02', title: 'Monitor Construction', text: 'Field surveyors capture GPS-tagged site photographs and progress, reviewed by block and district officers.' },
    { n: '03', title: 'Verify & Handover', text: 'On completion, engineers verify quality and location on the ground before the project is marked Completed.' }
  ];
  return <section className="section-space">
    <div className="container">
      <div className="row align-items-center g-5">
        <div className="col-lg-5">
          <p className="section-kicker">ABOUT THE MISSION</p>
          <h2>Every project tracked, from sanction to handover.</h2>
          <p className="section-text">In the Road Construction Department review of <b>15 July 2026</b>, the Hon'ble Chief Minister directed that all roads, bridges, culverts and flyovers be geo-tagged and delays face strict action. This portal implements that directive for Pakur district.</p>
          <a className="btn btn-outline-navy" href="#/about">How the mission works</a>
        </div>
        <div className="col-lg-7">
          <div className="phase-grid">
            {phases.map((p) => <div className="phase-card" key={p.n}>
              <span className="phase-number">{p.n}</span>
              <h4>{p.title}</h4>
              <p>{p.text}</p>
            </div>)}
          </div>
        </div>
      </div>
    </div>
  </section>;
}

/* ---------------- About ---------------- */

function AboutPage() {
  const ladder = [
    { role: 'District Collector (DC)', desc: 'Overall mission oversight. Creates and manages all official accounts. Full authority over every project.', tone: 'navy' },
    { role: 'Executive Engineer, RCD', desc: 'District road construction authority. Adds and manages projects in all six blocks, approves completion.', tone: 'saffron' },
    { role: 'Block Officers (6 blocks)', desc: 'One per block. Add and manage projects within their own block, review field reports.', tone: 'chakra' },
    { role: 'Field Surveyors', desc: 'On the ground. Capture GPS location with one click and upload site photographs with progress reports.', tone: 'green' },
    { role: 'Citizens (no login needed)', desc: 'View the live map, dashboards, reports, and every project\'s condition and field photos.', tone: 'muted' },
    { role: 'System Administrator (support)', desc: 'Maintains the portal and login accounts. Has no authority over project records — a safeguard so technical staff cannot alter official data.', tone: 'muted' }
  ];
  return <>
    <PageShell kicker="ABOUT THE MISSION" title="How Mission Road Geo-Tagging works">
      <div className="row g-5">
        <div className="col-lg-6">
          <p className="section-text">In the Road Construction Department review meeting held at Jharkhand Mantralaya on <b>15 July 2026</b>, the Hon'ble Chief Minister directed that <b>all roads, bridges, culverts and flyovers be geo-tagged</b>, set strict timelines for delayed projects, and ordered prompt action on complaints about potholes and construction quality.</p>
          <p className="section-text">This portal implements that directive for Pakur district. Every project is mapped with its alignment, monitored through GPS-tagged field photographs during construction, and verified on the ground before being declared complete. All of it is public — any citizen can see the condition of any road without logging in.</p>
          <MissionPhasesCompact />
        </div>
        <div className="col-lg-6">
          <h5 className="ladder-title">Who does what — the mission hierarchy</h5>
          <div className="ladder">
            {ladder.map((l, i) => <div className={`ladder-step tone-${l.tone}`} key={l.role}>
              <span className="ladder-rank">{i < 4 ? `Level ${i + 1}` : i === 4 ? 'Public' : 'Support'}</span>
              <strong>{l.role}</strong>
              <p>{l.desc}</p>
            </div>)}
          </div>
        </div>
      </div>
    </PageShell>
  </>;
}

function MissionPhasesCompact() {
  const phases = [
    ['01 · Geo-Tag at Sanction', 'Alignment and DPR details mapped before work begins.'],
    ['02 · Monitor Construction', 'GPS-tagged photos and progress from the field, reviewed by officers.'],
    ['03 · Verify & Handover', 'Ground verification of quality and location before completion.']
  ];
  return <div className="mt-4">
    {phases.map(([t, d]) => <div className="phase-line" key={t}><strong>{t}</strong><span>{d}</span></div>)}
  </div>;
}

/* ---------------- Map ---------------- */

function RoadMapSection({ assets }) {
  const [search, setSearch] = useState('');
  const [block, setBlock] = useState('all');
  const [category, setCategory] = useState('all');
  const [scheme, setScheme] = useState('all');
  const visible = useMemo(() => assets.filter((a) =>
    a.name.toLowerCase().includes(search.toLowerCase())
    && (block === 'all' || a.block === block)
    && (category === 'all' || a.category === category)
    && (scheme === 'all' || a.scheme === scheme)
  ), [assets, search, block, category, scheme]);

  return <div className="map-shell">
    <aside className="map-sidebar">
      <h5>Search &amp; Filter</h5>
      <label>Search by project name</label>
      <input className="form-control mb-3" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. bypass, bridge, PMGSY" />
      <label>Block</label>
      <select className="form-select mb-2" value={block} onChange={(e) => setBlock(e.target.value)}>
        <option value="all">All Blocks</option>
        {BLOCKS.map((b) => <option key={b}>{b}</option>)}
      </select>
      <label>Asset type</label>
      <select className="form-select mb-2" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="all">All Types</option>
        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
      </select>
      <label>Scheme</label>
      <select className="form-select mb-3" value={scheme} onChange={(e) => setScheme(e.target.value)}>
        <option value="all">All Schemes</option>
        {SCHEMES.map((s) => <option key={s}>{s}</option>)}
      </select>
      <div className="map-legend">
        {STATUSES.map((s) => <span key={s.key}><i className="legend-line" style={{ background: s.color }} />{s.key}</span>)}
      </div>
      <hr />
      <small>Showing <b>{visible.length}</b> of {assets.length} projects. Lines are roads; dots are bridges &amp; culverts.</small>
    </aside>
    <RoadMap items={visible} />
  </div>;
}

function RoadMap({ items }) {
  const target = useRef(null); const map = useRef(null); const layers = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  useEffect(() => {
    let active = true;
    import('leaflet').then(({ default: L }) => {
      if (!active || map.current) return;
      L.Icon.Default.mergeOptions({ iconRetinaUrl: markerIconRetina, iconUrl: markerIcon, shadowUrl: markerShadow });
      map.current = L.map(target.current, { scrollWheelZoom: false }).setView([24.48, 87.72], 10);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors' }).addTo(map.current);
      layers.current = L.layerGroup().addTo(map.current);
      setMapReady(true);
    }).catch(() => {});
    return () => { active = false; if (map.current) { map.current.remove(); map.current = null; layers.current = null; setMapReady(false); } };
  }, []);
  useEffect(() => {
    if (!mapReady || !map.current || !layers.current) return;
    import('leaflet').then(({ default: L }) => {
      if (!map.current || !layers.current) return;
      layers.current.clearLayers();
      items.forEach((a) => {
        if (!a.path.length) return; // alignment not mapped yet
        const color = statusColor(a.status);
        const popup = `<b>${a.name}</b><br>${a.category} · ${a.scheme} · ${a.block} Block<br>`
          + `<span style="color:${color};font-weight:700">● ${a.status}</span>${a.status === 'Under Construction' ? ` (${a.progress}%)` : ''}<br>`
          + `${a.lengthKm ? `${a.lengthKm} km · ` : ''}${formatCost(a.costLakh)}`
          + `${a.contractor ? `<br>${a.contractor}` : ''}`
          + `<br><small>Sanctioned ${formatDate(a.sanctionedOn)}${a.completedOn ? ` · Completed ${formatDate(a.completedOn)}` : ''}</small>`;
        if (a.path.length > 1) {
          L.polyline(a.path, { color, weight: 5, opacity: 0.9 }).addTo(layers.current).bindPopup(popup);
        } else {
          L.circleMarker(a.path[0], { radius: 9, weight: 2, color: '#ffffff', fillColor: color, fillOpacity: 0.95 })
            .addTo(layers.current).bindPopup(popup);
        }
      });
    });
  }, [items, mapReady]);
  return <div ref={target} className="leaflet-container">{!mapReady && <div className="map-loading">Loading interactive map...</div>}</div>;
}

/* ---------------- Track Projects (public) ---------------- */

function ProjectTracker({ assets, live }) {
  const [block, setBlock] = useState('all');
  const [status, setStatus] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [surveys, setSurveys] = useState([]);
  const list = useMemo(() => assets.filter((a) =>
    (block === 'all' || a.block === block) && (status === 'all' || a.status === status)
  ), [assets, block, status]);
  const selected = assets.find((a) => a.id === selectedId) ?? list[0] ?? null;

  useEffect(() => {
    if (!selected || !live) { setSurveys([]); return; }
    let active = true;
    fetch(`/api/assets/${selected.id}/surveys`).then((r) => r.json())
      .then((rows) => { if (active) setSurveys(rows); })
      .catch(() => { if (active) setSurveys([]); });
    return () => { active = false; };
  }, [selected?.id, live]);

  return <PageShell kicker="TRACK PROJECTS" title="See the condition of any road project">
    <div className="row g-2 mb-4 tracker-filters">
      <div className="col-6 col-md-3">
        <label>Select block</label>
        <select className="form-select" value={block} onChange={(e) => { setBlock(e.target.value); setSelectedId(null); }}>
          <option value="all">All Blocks</option>
          {BLOCKS.map((b) => <option key={b}>{b}</option>)}
        </select>
      </div>
      <div className="col-6 col-md-3">
        <label>Select status</label>
        <select className="form-select" value={status} onChange={(e) => { setStatus(e.target.value); setSelectedId(null); }}>
          <option value="all">All Projects</option>
          {STATUSES.map((s) => <option key={s.key}>{s.key}</option>)}
        </select>
      </div>
      <div className="col-12 col-md-6 d-flex align-items-end">
        <small className="text-muted mb-1">{list.length} project{list.length === 1 ? '' : 's'} found{block !== 'all' ? ` in ${block} block` : ''}</small>
      </div>
    </div>
    <div className="tracker">
      <div className="tracker-list">
        {list.length === 0 && <p className="text-muted small p-3 mb-0">No projects with this status.</p>}
        {list.map((a) => <button key={a.id} className={`tracker-item ${selected?.id === a.id ? 'active' : ''}`} onClick={() => setSelectedId(a.id)}>
          <strong>{a.name}</strong>
          <small>{a.block} Block · {a.category} · <span style={{ color: statusColor(a.status), fontWeight: 700 }}>{a.status}</span></small>
        </button>)}
      </div>
      {selected && <div className="tracker-detail">
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
          <div>
            <h4 className="mb-1">{selected.name}</h4>
            <small className="text-muted">{selected.category} · {selected.scheme} · {selected.block} Block</small>
          </div>
          <span className="status-pill" style={{ background: statusColor(selected.status) }}>{selected.status}</span>
        </div>
        <div className="tracker-facts">
          {selected.lengthKm > 0 && <span><b>{selected.lengthKm}</b> km</span>}
          <span><b>{formatCost(selected.costLakh)}</b> sanctioned cost</span>
          {selected.contractor && <span>{selected.contractor}</span>}
          <span>Sanctioned {formatDate(selected.sanctionedOn)}</span>
          {selected.completedOn && <span>Completed {formatDate(selected.completedOn)}</span>}
        </div>
        <div className="d-flex align-items-center gap-2 my-3">
          <div className="progress-track flex-grow-1"><span style={{ width: `${selected.progress}%` }} /></div>
          <b>{selected.progress}%</b>
        </div>
        <h6>Field reports {surveys.length > 0 && `(${surveys.length})`}</h6>
        {surveys.length === 0 && <p className="text-muted small">No geo-tagged field reports yet for this project.</p>}
        <div className="survey-grid">
          {surveys.map((s) => <figure className="survey-card" key={s.id}>
            {s.photoUrl && <img src={s.photoUrl} alt={`Site photo: ${s.note || selected.name}`} loading="lazy" />}
            <figcaption>
              {s.note && <p>{s.note}</p>}
              <small>{s.progress !== null ? `${s.progress}% · ` : ''}{formatDate(s.createdAt)} · {s.byName}</small>
            </figcaption>
          </figure>)}
        </div>
      </div>}
    </div>
  </PageShell>;
}

/* ---------------- Dashboard, Reports ---------------- */

function Dashboard({ stats }) {
  const bars = useRef(null); const doughnut = useRef(null);
  useEffect(() => {
    let bar; let donut; let active = true;
    import('chart.js/auto').then(({ default: Chart }) => {
      if (!active) return;
      const grid = '#e1e0d9'; const ink = '#898781';
      bar = new Chart(bars.current, {
        type: 'bar',
        data: {
          labels: stats.byBlock.map((r) => r.block),
          datasets: [{ label: 'Km mapped', data: stats.byBlock.map((r) => r.km), backgroundColor: '#2a78d6', borderRadius: 4, barPercentage: 0.55 }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false }, ticks: { color: ink } },
            y: { grid: { color: grid }, border: { display: false }, ticks: { color: ink, precision: 0 } }
          }
        }
      });
      donut = new Chart(doughnut.current, {
        type: 'doughnut',
        data: {
          labels: STATUSES.map((s) => s.key),
          datasets: [{
            data: [stats.sanctioned, stats.underConstruction, stats.completed],
            backgroundColor: STATUSES.map((s) => s.color),
            borderWidth: 2, borderColor: '#ffffff'
          }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: '#52514e' } } } }
      });
    }).catch(() => {});
    return () => { active = false; bar?.destroy(); donut?.destroy(); };
  }, [stats]);
  return <section className="section-space">
    <div className="container">
      <p className="section-kicker">DISTRICT DASHBOARD</p>
      <h2>Progress at a glance</h2>
      <div className="row g-4 mt-1">
        <div className="col-lg-7"><div className="chart-card"><h5>Road length mapped by block (km)</h5><canvas ref={bars} /></div></div>
        <div className="col-lg-5"><div className="chart-card"><h5>Project status</h5><canvas ref={doughnut} /></div></div>
      </div>
    </div>
  </section>;
}

function Reports({ stats }) {
  return <PageShell kicker="BLOCK-WISE REPORT" title="Construction progress by block">
    <div className="report-card">
      <div className="table-responsive">
        <table className="table align-middle mb-0">
          <thead>
            <tr><th>Block</th><th className="text-end">Projects</th><th className="text-end">Length (km)</th><th className="text-end">Completed</th><th style={{ width: '28%' }}>Length completed</th></tr>
          </thead>
          <tbody>
            {stats.byBlock.map((r) => {
              const pct = r.km ? Math.round((r.completedKm / r.km) * 100) : 0;
              return <tr key={r.block}>
                <td className="fw-semibold">{r.block}</td>
                <td className="text-end num">{r.projects}</td>
                <td className="text-end num">{r.km}</td>
                <td className="text-end num">{r.completed}</td>
                <td><div className="progress-track"><span style={{ width: `${pct}%` }} /></div><small className="pct">{r.completedKm} km ({pct}%)</small></td>
              </tr>;
            })}
          </tbody>
          <tfoot>
            <tr><th>District Total</th><th className="text-end num">{stats.projects}</th><th className="text-end num">{stats.km}</th><th className="text-end num">{stats.completed}</th><th><small className="pct">{stats.completedKm} km ({stats.km ? Math.round((stats.completedKm / stats.km) * 100) : 0}%)</small></th></tr>
          </tfoot>
        </table>
      </div>
    </div>
  </PageShell>;
}

/* ---------------- Gallery ---------------- */

function GalleryPage({ live }) {
  const [surveys, setSurveys] = useState([]);
  useEffect(() => {
    if (!live) return;
    let active = true;
    fetch('/api/surveys/recent?limit=24').then((r) => r.json())
      .then((rows) => { if (active) setSurveys(rows); })
      .catch(() => {});
    return () => { active = false; };
  }, [live]);

  return <PageShell kicker="FIELD GALLERY" title="Geo-tagged photos from the ground">
    {surveys.length === 0
      ? <p className="text-muted">No field photographs yet. Photos uploaded by field surveyors appear here automatically — sign in as a surveyor, pick a project and upload the first site photo.</p>
      : <div className="row g-4">
        {surveys.map((s) => <div className="col-6 col-lg-4" key={s.id}>
          <figure className="gallery-card">
            <img className="gallery-img" src={s.photoUrl} alt={`Site photo: ${s.assetName}`} loading="lazy" />
            <figcaption>
              <strong>{s.assetName}</strong>
              <small>{s.block} Block · {formatDate(s.createdAt)} · {s.byName}</small>
            </figcaption>
          </figure>
        </div>)}
      </div>}
  </PageShell>;
}

/* ---------------- Updates ---------------- */

function UpdateCards() {
  const items = [
    { date: '15 JUL 2026', title: 'CM directs geo-tagging of all roads, bridges and flyovers', text: 'In the Road Construction Department review, the Hon\'ble Chief Minister ordered geo-tagging of all works and strict action against delays.', featured: true },
    { date: '16 JUL 2026', title: 'Pakur begins geo-tagging drive for ongoing road works', text: 'District teams started mapping alignments of all under-construction roads and bridges across the six blocks.' },
    { date: '17 JUL 2026', title: 'Pothole and quality complaints to get priority action', text: 'Complaints received through social media and the press will be verified on site and tracked to closure on this portal.' }
  ];
  return <div className="row g-4 mt-1">
    {items.map((u) => <div className="col-md-4" key={u.title}>
      <article className={u.featured ? 'update-card featured' : 'update-card'}>
        <small>{u.date}</small>
        <h4>{u.title}</h4>
        <p>{u.text}</p>
      </article>
    </div>)}
  </div>;
}

function UpdatesPage() {
  return <PageShell kicker="LATEST UPDATES" title="From the district"><UpdateCards /></PageShell>;
}

/* ---------------- Login & role desks ---------------- */

function LoginPanel({ live, onLogin }) {
  const [officialId, setOfficialId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!live) { setError('The backend server is not running, so login is unavailable.'); return; }
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ officialId, password })
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Login failed.');
      onLogin(body);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return <section className="section-space login-band page-top">
    <div className="container">
      <div className="row justify-content-center">
        <div className="col-lg-5 col-md-7">
          <div className="login-card">
            <p className="section-kicker mb-1">FOR AUTHORIZED OFFICIALS</p>
            <h3>Official Login</h3>
            <p className="small text-muted">DC, RCD engineers, block officers and field surveyors sign in here. Each role sees its own desk.</p>
            <form onSubmit={submit}>
              <label>Official ID</label>
              <input className="form-control mb-3" value={officialId} onChange={(e) => setOfficialId(e.target.value)} placeholder="e.g. PAK-BLK-PAKUR" autoComplete="username" />
              <label>Password</label>
              <input type="password" className="form-control mb-3" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
              {error && <div className="alert alert-danger py-2 small">{error}</div>}
              <button className="btn btn-saffron w-100" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign In'}</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  </section>;
}

function useApiCall(auth, onAuthExpired) {
  return useCallback(async (path, options) => {
    const res = await fetch(path, {
      ...options,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.token}`, ...options?.headers }
    });
    if (res.status === 401) { onAuthExpired(); throw new Error('Your session expired. Please sign in again.'); }
    const body = res.status === 204 ? {} : await res.json();
    if (!res.ok) throw new Error(body.error || 'Request failed.');
    return body;
  }, [auth.token, onAuthExpired]);
}

function Desk({ auth, assets, onChanged, onLogout, onAuthExpired }) {
  const rank = RANK[auth.role] ?? 0;
  const isAdmin = auth.role === 'Admin';
  return <section className="section-space login-band page-top">
    <div className="container">
      <div className="admin-card">
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
          <div>
            <p className="section-kicker mb-1">OFFICIALS' DESK</p>
            <h3 className="mb-0">Welcome, {auth.displayName}</h3>
            <small className="text-muted">{ROLE_LABEL[auth.role] ?? auth.role}{auth.block ? ` · ${auth.block} Block` : isAdmin ? ' · Portal support' : ' · District level'}</small>
          </div>
          <button className="btn btn-outline-navy btn-sm" onClick={onLogout}>Sign out</button>
        </div>
        {isAdmin && <div className="alert alert-info py-2 small">System Administrator accounts maintain the portal and its logins only. Project records are managed by the Executive Engineer and block officers.</div>}
        {auth.role === 'DC' && <div className="alert alert-info py-2 small">The District Collector's desk is oversight-only. Projects are sanctioned by the Executive Engineer, executed by block officers, and geo-tagged by field surveyors — all visible on the public pages.</div>}
        {rank === 1 && <SurveyorDesk auth={auth} assets={assets} onChanged={onChanged} onAuthExpired={onAuthExpired} />}
        {auth.role === 'RCD' && <RcdDesk auth={auth} assets={assets} onChanged={onChanged} onAuthExpired={onAuthExpired} />}
        {auth.role === 'BlockOfficer' && <BlockDesk auth={auth} assets={assets} onChanged={onChanged} onAuthExpired={onAuthExpired} />}
        {auth.role === 'RCD' && <AccountsViewer auth={auth} onAuthExpired={onAuthExpired} title="Your subordinates" note="Block officers and field surveyors reporting to you. Account changes are handled by the System Administrator." />}
        {auth.role === 'DC' && <AccountsViewer auth={auth} onAuthExpired={onAuthExpired} title="All official accounts" note="Oversight view. Account creation, edits and password resets are handled by the System Administrator." />}
        {isAdmin && <UserManagement auth={auth} onAuthExpired={onAuthExpired} />}
      </div>
    </div>
  </section>;
}

/* Surveyor: pick a project, capture GPS, upload a photo. */
function SurveyorDesk({ auth, assets, onChanged, onAuthExpired }) {
  const call = useApiCall(auth, onAuthExpired);
  const mine = assets.filter((a) => a.block === auth.block && a.status !== 'Completed');
  const [assetId, setAssetId] = useState('');
  const [coords, setCoords] = useState(null);
  const [photo, setPhoto] = useState(null); // { dataUrl, name }
  const [note, setNote] = useState('');
  const [progress, setProgress] = useState('');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const capture = () => navigator.geolocation?.getCurrentPosition(
    ({ coords: c }) => setCoords([Number(c.latitude.toFixed(6)), Number(c.longitude.toFixed(6))]),
    () => window.alert('Location access was not available. Please allow it and try again.')
  );

  const pickPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhoto({ dataUrl: reader.result, name: file.name });
    reader.readAsDataURL(file);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!assetId) { setMessage({ kind: 'danger', text: 'Choose a project first.' }); return; }
    if (!coords) { setMessage({ kind: 'danger', text: 'Capture your GPS location first — that is the geo-tag.' }); return; }
    setBusy(true); setMessage(null);
    try {
      await call(`/api/assets/${assetId}/surveys`, {
        method: 'POST',
        body: JSON.stringify({ photo: photo?.dataUrl, lat: coords[0], lng: coords[1], note, progress: progress === '' ? null : Number(progress) })
      });
      setMessage({ kind: 'success', text: 'Field report submitted. It is now visible to officers and the public.' });
      setCoords(null); setPhoto(null); setNote(''); setProgress('');
      onChanged();
    } catch (err) {
      setMessage({ kind: 'danger', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return <>
    {message && <div className={`alert alert-${message.kind} py-2 small`}>{message.text}</div>}
    <div className="row g-4">
      <div className="col-lg-6">
        <h5>Submit a field report — {auth.block} Block</h5>
        <form onSubmit={submit}>
          <label>Project</label>
          <select className="form-select mb-2" value={assetId} onChange={(e) => setAssetId(e.target.value)}>
            <option value="">Choose a project…</option>
            {mine.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.status})</option>)}
          </select>
          <label>1 · Geo-tag your location</label>
          <div className="d-flex align-items-center gap-2 mb-2">
            <button type="button" className="btn btn-outline-navy btn-sm" onClick={capture}>📍 Capture my GPS location</button>
            <small className={coords ? 'text-success fw-bold' : 'text-muted'}>{coords ? `${coords[0]}, ${coords[1]}` : 'not captured yet'}</small>
          </div>
          <label>2 · Site photograph</label>
          <input type="file" accept="image/*" capture="environment" className="form-control mb-1" onChange={pickPhoto} />
          {photo && <small className="text-success fw-bold d-block mb-2">✓ {photo.name}</small>}
          <label>3 · Note (optional)</label>
          <input className="form-control mb-2" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Bitumen layer laid up to km 9" />
          <label>Work progress % (optional)</label>
          <input type="number" min="0" max="100" className="form-control mb-3" value={progress} onChange={(e) => setProgress(e.target.value)} placeholder="e.g. 60" />
          <button className="btn btn-saffron w-100" disabled={busy}>{busy ? 'Uploading…' : 'Submit field report'}</button>
        </form>
      </div>
      <div className="col-lg-6">
        <h5>Your block's active projects ({mine.length})</h5>
        <div className="pending-list">
          {mine.map((a) => <div className="pending-row" key={a.id}>
            <div className="flex-grow-1">
              <strong>{a.name}</strong>
              <small>{a.category} · <span style={{ color: statusColor(a.status), fontWeight: 700 }}>{a.status}</span> · {a.progress}%</small>
            </div>
          </div>)}
          {mine.length === 0 && <p className="text-muted small p-3 mb-0">No active projects in your block.</p>}
        </div>
        <small className="text-muted d-block mt-2">Your reports update recorded progress, but only block/district officers can declare a project Completed.</small>
      </div>
    </div>
  </>;
}

/* Shared status-action hook for RCD and block officers. */
function useStatusActions(auth, onChanged, onAuthExpired, setMessage) {
  const call = useApiCall(auth, onAuthExpired);
  const update = async (asset, payload) => {
    setMessage(null);
    try {
      await call(`/api/assets/${asset.id}/status`, { method: 'PUT', body: JSON.stringify(payload) });
      onChanged();
    } catch (err) {
      setMessage({ kind: 'danger', text: err.message });
    }
  };
  const updateProgress = (asset) => {
    const answer = window.prompt(`Progress % for "${asset.name}" (currently ${asset.progress}%):`, asset.progress);
    if (answer === null) return;
    update(asset, { status: 'Under Construction', progress: Number(answer) });
  };
  return { call, update, updateProgress };
}

function StatusButtons({ asset, update, updateProgress }) {
  return <>
    {asset.status === 'Sanctioned' && <button className="btn btn-sm btn-outline-navy" onClick={() => update(asset, { status: 'Under Construction', progress: 5 })}>Start work</button>}
    {asset.status === 'Under Construction' && <button className="btn btn-sm btn-outline-navy" onClick={() => updateProgress(asset)}>Update {asset.progress}%</button>}
    <button className="btn btn-sm btn-success" onClick={() => update(asset, { status: 'Completed' })}>Mark Completed</button>
  </>;
}

/* Executive Engineer: sanctions projects (via the + Add Project page), oversees
   every block, approves completion, and can remove wrongly entered projects. */
function RcdDesk({ auth, assets, onChanged, onAuthExpired }) {
  const [message, setMessage] = useState(null);
  const { call, update, updateProgress } = useStatusActions(auth, onChanged, onAuthExpired, setMessage);
  const open = assets.filter((a) => a.status !== 'Completed');

  const remove = async (asset) => {
    if (!window.confirm(`Delete "${asset.name}" from the registry?`)) return;
    setMessage(null);
    try {
      await call(`/api/assets/${asset.id}`, { method: 'DELETE' });
      onChanged();
    } catch (err) {
      setMessage({ kind: 'danger', text: err.message });
    }
  };

  const editFund = async (asset) => {
    const answer = window.prompt(`Sanctioned cost for "${asset.name}" (₹ lakh):`, asset.costLakh);
    if (answer === null) return;
    setMessage(null);
    try {
      await call(`/api/assets/${asset.id}/details`, { method: 'PUT', body: JSON.stringify({ costLakh: Number(answer) }) });
      onChanged();
    } catch (err) {
      setMessage({ kind: 'danger', text: err.message });
    }
  };

  return <>
    {message && <div className={`alert alert-${message.kind} py-2 small`}>{message.text}</div>}
    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
      <h5 className="mb-0">Sanctioned &amp; ongoing projects ({open.length})</h5>
      <a className="btn btn-saffron add-btn" href="#/add-project"><span className="add-plus">+</span> Add Project</a>
    </div>
    {open.length === 0 && <p className="text-muted small">Every project in the registry is completed. 🎉</p>}
    <div className="pending-list">
      {open.map((a) => <div className="pending-row" key={a.id}>
        <div className="flex-grow-1">
          <strong>{a.name}</strong>
          <small>{a.category} · {a.scheme} · {a.block} Block · {formatCost(a.costLakh)} · <span style={{ color: statusColor(a.status), fontWeight: 700 }}>{a.status}</span>{!a.path.length ? ' · ⚠ alignment pending (block officer)' : ''}</small>
          {a.status === 'Under Construction' && <div className="progress-track mt-1" style={{ maxWidth: 220 }}><span style={{ width: `${a.progress}%` }} /></div>}
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <StatusButtons asset={a} update={update} updateProgress={updateProgress} />
          <button className="btn btn-sm btn-outline-navy" onClick={() => editFund(a)}>Fund</button>
          <button className="btn btn-sm btn-outline-danger" onClick={() => remove(a)}>Delete</button>
        </div>
      </div>)}
    </div>
  </>;
}

/* Block officer: completes execution details of projects the Executive Engineer
   assigned to their block — contractor, length, alignment — and tracks status. */
function BlockDesk({ auth, assets, onChanged, onAuthExpired }) {
  const [message, setMessage] = useState(null);
  const { call, update, updateProgress } = useStatusActions(auth, onChanged, onAuthExpired, setMessage);
  const mine = assets.filter((a) => a.block === auth.block);
  const open = mine.filter((a) => a.status !== 'Completed');
  const [editing, setEditing] = useState(null); // { id, contractor, lengthKm, startLat, startLng, endLat, endLng }
  const setEdit = (key) => (e) => setEditing((f) => ({ ...f, [key]: e.target.value }));

  const startEdit = (a) => {
    setMessage(null);
    setEditing({
      id: a.id, contractor: a.contractor, lengthKm: a.lengthKm || '',
      startLat: a.path[0]?.[0] ?? '', startLng: a.path[0]?.[1] ?? '',
      endLat: a.path.length > 1 ? a.path[a.path.length - 1][0] : '', endLng: a.path.length > 1 ? a.path[a.path.length - 1][1] : ''
    });
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    setMessage(null);
    const path = [];
    if (editing.startLat && editing.startLng) path.push([Number(editing.startLat), Number(editing.startLng)]);
    if (editing.endLat && editing.endLng) path.push([Number(editing.endLat), Number(editing.endLng)]);
    try {
      await call(`/api/assets/${editing.id}/details`, {
        method: 'PUT',
        body: JSON.stringify({ contractor: editing.contractor, lengthKm: editing.lengthKm, path })
      });
      setMessage({ kind: 'success', text: 'Project details saved.' });
      setEditing(null);
      onChanged();
    } catch (err) {
      setMessage({ kind: 'danger', text: err.message });
    }
  };

  const useMyLocation = () => navigator.geolocation?.getCurrentPosition(
    ({ coords }) => setEditing((f) => ({ ...f, startLat: coords.latitude.toFixed(6), startLng: coords.longitude.toFixed(6) })),
    () => window.alert('Location access was not available. Please allow it and try again.')
  );

  return <>
    <div className="alert alert-info py-2 small">Projects below were assigned to <b>{auth.block} block</b> by the Executive Engineer. Fill in the execution details — contractor, measured length and alignment coordinates — and keep the status updated.</div>
    {message && <div className={`alert alert-${message.kind} py-2 small`}>{message.text}</div>}
    <h5>Your block's projects ({open.length} active)</h5>
    {open.length === 0 && <p className="text-muted small">No active projects assigned to your block.</p>}
    <div className="pending-list">
      {open.map((a) => {
        if (editing?.id === a.id) {
          return <form className="pending-row edit-row" key={a.id} onSubmit={saveEdit}>
            <div className="flex-grow-1">
              <strong className="d-block mb-2">{a.name}</strong>
              <div className="row g-2">
                <div className="col-6"><input className="form-control form-control-sm" value={editing.contractor} onChange={setEdit('contractor')} placeholder="Contractor (e.g. M/s ...)" /></div>
                <div className="col-6"><input className="form-control form-control-sm" value={editing.lengthKm} onChange={setEdit('lengthKm')} placeholder="Measured length (km)" /></div>
                <div className="col-3"><input className="form-control form-control-sm" value={editing.startLat} onChange={setEdit('startLat')} placeholder="Start lat" /></div>
                <div className="col-3"><input className="form-control form-control-sm" value={editing.startLng} onChange={setEdit('startLng')} placeholder="Start lng" /></div>
                <div className="col-3"><input className="form-control form-control-sm" value={editing.endLat} onChange={setEdit('endLat')} placeholder="End lat (opt.)" /></div>
                <div className="col-3"><input className="form-control form-control-sm" value={editing.endLng} onChange={setEdit('endLng')} placeholder="End lng (opt.)" /></div>
              </div>
              <button type="button" className="btn btn-sm btn-outline-navy mt-2" onClick={useMyLocation}>📍 Use my location as start</button>
            </div>
            <div className="d-flex gap-2">
              <button className="btn btn-sm btn-success" type="submit">Save</button>
              <button className="btn btn-sm btn-outline-navy" type="button" onClick={() => setEditing(null)}>Cancel</button>
            </div>
          </form>;
        }
        return <div className="pending-row" key={a.id}>
          <div className="flex-grow-1">
            <strong>{a.name}</strong>
            <small>{a.category} · {a.scheme} · <span style={{ color: statusColor(a.status), fontWeight: 700 }}>{a.status}</span>{!a.path.length ? ' · ⚠ alignment not mapped yet' : ''}{a.contractor ? ` · ${a.contractor}` : ' · contractor not entered'}</small>
            {a.status === 'Under Construction' && <div className="progress-track mt-1" style={{ maxWidth: 220 }}><span style={{ width: `${a.progress}%` }} /></div>}
          </div>
          <div className="d-flex gap-2 flex-wrap">
            <button className="btn btn-sm btn-outline-navy" onClick={() => startEdit(a)}>Fill details</button>
            <StatusButtons asset={a} update={update} updateProgress={updateProgress} />
          </div>
        </div>;
      })}
    </div>
  </>;
}

/* Dedicated + Add Project page — Executive Engineer only. */
function AddProjectPage({ auth, onChanged, onAuthExpired }) {
  const isRcd = auth?.role === 'RCD';
  const call = useApiCall(auth ?? { token: '' }, onAuthExpired ?? (() => {}));
  const empty = { name: '', category: CATEGORIES[0], scheme: SCHEMES[0], block: BLOCKS[0], lengthKm: '', costLakh: '', contractor: '' };
  const [form, setForm] = useState(empty);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  if (!isRcd) {
    return <PageShell kicker="ADD PROJECT" title="Executive Engineer only">
      <p className="text-muted">New projects are sanctioned by the Executive Engineer (RCD). {auth ? 'Your role does not include this power.' : <>Please <a href="#/login">sign in</a> with the Executive Engineer account.</>}</p>
    </PageShell>;
  }

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const created = await call('/api/assets', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name, category: form.category, scheme: form.scheme, block: form.block,
          lengthKm: Number(form.lengthKm || 0), costLakh: Number(form.costLakh || 0), contractor: form.contractor
        })
      });
      setSaved(created);
      setForm(empty);
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (saved) {
    return <PageShell kicker="ADD PROJECT" title="Project sanctioned ✓">
      <p>"<b>{saved.name}</b>" has been added to the {saved.block} block registry as <b>Sanctioned</b>. The {saved.block} block officer can now fill in the contractor and alignment details, and field surveyors can begin geo-tagged reporting.</p>
      <div className="d-flex gap-2">
        <button className="btn btn-saffron" onClick={() => setSaved(null)}><span className="add-plus">+</span> Add another</button>
        <a className="btn btn-outline-navy" href="#/login">Back to My Desk</a>
      </div>
    </PageShell>;
  }

  return <PageShell kicker="ADD PROJECT · EXECUTIVE ENGINEER" title="Sanction a new project">
    <div className="row">
      <div className="col-lg-6">
        <form onSubmit={submit} className="add-form">
          <label>Project name</label>
          <input className="form-control mb-2" value={form.name} onChange={set('name')} placeholder="e.g. Gopalpur–Rajdaha Road" required />
          <div className="row g-2">
            <div className="col-6">
              <label>Asset type</label>
              <select className="form-select mb-2" value={form.category} onChange={set('category')}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="col-6">
              <label>Assign to block</label>
              <select className="form-select mb-2" value={form.block} onChange={set('block')}>
                {BLOCKS.map((b) => <option key={b}>{b}</option>)}
              </select>
            </div>
          </div>
          <label>Funding scheme</label>
          <select className="form-select mb-2" value={form.scheme} onChange={set('scheme')}>
            {SCHEMES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <div className="row g-2">
            <div className="col-6">
              <label>Sanctioned length (km)</label>
              <input className="form-control mb-2" value={form.lengthKm} onChange={set('lengthKm')} placeholder="4.2" />
            </div>
            <div className="col-6">
              <label>Sanctioned cost (₹ lakh)</label>
              <input className="form-control mb-2" value={form.costLakh} onChange={set('costLakh')} placeholder="350" required />
            </div>
          </div>
          <label>Contractor (optional — block officer can add later)</label>
          <input className="form-control mb-3" value={form.contractor} onChange={set('contractor')} placeholder="e.g. M/s ..." />
          {error && <div className="alert alert-danger py-2 small">{error}</div>}
          <button className="btn btn-saffron px-4" disabled={busy}>{busy ? 'Saving…' : 'Sanction project'}</button>
        </form>
      </div>
      <div className="col-lg-5 offset-lg-1">
        <div className="phase-line"><strong>What happens next</strong><span /></div>
        <div className="phase-line"><strong>1 · Block officer</strong><span>fills contractor, measured length and alignment coordinates for {form.block} block.</span></div>
        <div className="phase-line"><strong>2 · Field surveyor</strong><span>geo-tags the site with GPS and photographs.</span></div>
        <div className="phase-line"><strong>3 · Completion</strong><span>verified on the ground before the project is marked Completed.</span></div>
      </div>
    </div>
  </PageShell>;
}

/* View-only account list for DC (all accounts) and RCD (subordinates), with a
   block dropdown. The server scopes what each role receives. */
function AccountsViewer({ auth, onAuthExpired, title, note }) {
  const call = useApiCall(auth, onAuthExpired);
  const [officials, setOfficials] = useState([]);
  const [block, setBlock] = useState('all');
  useEffect(() => { call('/api/officials').then(setOfficials).catch(() => {}); }, [call]);
  const list = officials.filter((o) =>
    block === 'all' ? true : block === 'district' ? !o.block : o.block === block
  );
  return <div className="mt-4 desk-divider">
    <div className="d-flex justify-content-between align-items-end flex-wrap gap-2 mb-2">
      <h5 className="mb-0">{title} ({list.length})</h5>
      <div>
        <label className="viewer-label">Select block</label>
        <select className="form-select form-select-sm" value={block} onChange={(e) => setBlock(e.target.value)}>
          <option value="all">All</option>
          {auth.role === 'DC' && <option value="district">District level</option>}
          {BLOCKS.map((b) => <option key={b}>{b}</option>)}
        </select>
      </div>
    </div>
    <div className="pending-list">
      {list.map((o) => <div className="pending-row" key={o.id}>
        <div className="flex-grow-1">
          <strong>{o.displayName}</strong>
          <small>{o.officialId} · {ROLE_LABEL[o.role] ?? o.role}{o.block ? ` · ${o.block} Block` : ' · District level'}</small>
        </div>
      </div>)}
      {list.length === 0 && <p className="text-muted small p-3 mb-0">No accounts match this filter.</p>}
    </div>
    {note && <small className="text-muted d-block mt-2">{note}</small>}
  </div>;
}

/* System Administrator only: create accounts, edit details, reset passwords.
   Officer posts (DC, RCD, Block Officers) are permanent and cannot be removed. */
const PROTECTED_ROLES = ['DC', 'RCD', 'BlockOfficer'];

function UserManagement({ auth, onAuthExpired }) {
  const call = useApiCall(auth, onAuthExpired);
  const [officials, setOfficials] = useState([]);
  const [form, setForm] = useState({ officialId: '', displayName: '', role: 'Surveyor', block: BLOCKS[0], password: '' });
  const [editing, setEditing] = useState(null); // { id, displayName, role, block, password }
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setEdit = (key) => (e) => setEditing((f) => ({ ...f, [key]: e.target.value }));

  const load = useCallback(() => {
    call('/api/officials').then(setOfficials).catch(() => {});
  }, [call]);
  useEffect(() => { load(); }, [load]);

  const create = async (e) => {
    e.preventDefault();
    setBusy(true); setMessage(null);
    try {
      await call('/api/officials', { method: 'POST', body: JSON.stringify(form) });
      setMessage({ kind: 'success', text: `Account ${form.officialId} created. Share the password securely.` });
      setForm({ officialId: '', displayName: '', role: 'Surveyor', block: BLOCKS[0], password: '' });
      load();
    } catch (err) {
      setMessage({ kind: 'danger', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (o) => {
    if (!window.confirm(`Remove account ${o.officialId} (${o.displayName})?`)) return;
    try {
      await call(`/api/officials/${o.id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setMessage({ kind: 'danger', text: err.message });
    }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    setMessage(null);
    try {
      const payload = { displayName: editing.displayName, block: editing.block };
      if (editing.password) payload.password = editing.password;
      await call(`/api/officials/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      setMessage({ kind: 'success', text: 'Account details updated.' });
      setEditing(null);
      load();
    } catch (err) {
      setMessage({ kind: 'danger', text: err.message });
    }
  };

  const needsBlock = form.role === 'BlockOfficer' || form.role === 'Surveyor';

  return <div className="mt-4 desk-divider">
    <h5>Manage official accounts <span className="text-muted fw-normal">(System Administrator)</span></h5>
    {message && <div className={`alert alert-${message.kind} py-2 small`}>{message.text}</div>}
    <div className="row g-4">
      <div className="col-lg-5">
        <form onSubmit={create}>
          <div className="row g-2">
            <div className="col-6">
              <label>Official ID</label>
              <input className="form-control mb-2" value={form.officialId} onChange={set('officialId')} placeholder="PAK-SUR-002" required />
            </div>
            <div className="col-6">
              <label>Full name / post</label>
              <input className="form-control mb-2" value={form.displayName} onChange={set('displayName')} placeholder="Field Surveyor, Maheshpur" required />
            </div>
          </div>
          <div className="row g-2">
            <div className="col-6">
              <label>Role</label>
              <select className="form-select mb-2" value={form.role} onChange={set('role')}>
                <option value="Surveyor">Field Surveyor</option>
                <option value="BlockOfficer">Block Officer</option>
                <option value="RCD">Executive Engineer, RCD</option>
                <option value="DC">District Collector</option>
                <option value="Admin">System Administrator (accounts only)</option>
              </select>
            </div>
            <div className="col-6">
              <label>Block {needsBlock ? '' : '(not needed)'}</label>
              <select className="form-select mb-2" value={form.block} onChange={set('block')} disabled={!needsBlock}>
                {BLOCKS.map((b) => <option key={b}>{b}</option>)}
              </select>
            </div>
          </div>
          <label>Password (min 8 characters)</label>
          <input type="password" className="form-control mb-3" value={form.password} onChange={set('password')} required minLength={8} />
          <button className="btn btn-saffron w-100" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        </form>
      </div>
      <div className="col-lg-7">
        <div className="pending-list">
          {officials.map((o) => {
            const isSelf = o.officialId === auth.officialId;
            const removable = !isSelf && !PROTECTED_ROLES.includes(o.role);
            const blockScoped = editing?.role === 'BlockOfficer' || editing?.role === 'Surveyor';
            if (editing?.id === o.id) {
              return <form className="pending-row edit-row" key={o.id} onSubmit={saveEdit}>
                <div className="flex-grow-1">
                  <small className="text-muted d-block mb-1">{o.officialId} · {ROLE_LABEL[o.role] ?? o.role}</small>
                  <div className="row g-2">
                    <div className="col-6"><input className="form-control form-control-sm" value={editing.displayName} onChange={setEdit('displayName')} placeholder="Full name / post" required /></div>
                    <div className="col-6"><input type="password" className="form-control form-control-sm" value={editing.password} onChange={setEdit('password')} placeholder="New password (optional)" minLength={8} /></div>
                    {blockScoped && <div className="col-6">
                      <select className="form-select form-select-sm" value={editing.block || BLOCKS[0]} onChange={setEdit('block')}>
                        {BLOCKS.map((b) => <option key={b}>{b}</option>)}
                      </select>
                    </div>}
                  </div>
                </div>
                <div className="d-flex gap-2">
                  <button className="btn btn-sm btn-success" type="submit">Save</button>
                  <button className="btn btn-sm btn-outline-navy" type="button" onClick={() => setEditing(null)}>Cancel</button>
                </div>
              </form>;
            }
            return <div className="pending-row" key={o.id}>
              <div className="flex-grow-1">
                <strong>{o.displayName}</strong>
                <small>{o.officialId} · {ROLE_LABEL[o.role] ?? o.role}{o.block ? ` · ${o.block}` : ''}{!removable && !isSelf ? ' · 🔒 protected post' : ''}</small>
              </div>
              <div className="d-flex gap-2">
                <button className="btn btn-sm btn-outline-navy" onClick={() => { setMessage(null); setEditing({ id: o.id, displayName: o.displayName, role: o.role, block: o.block || BLOCKS[0], password: '' }); }}>Edit</button>
                {removable && <button className="btn btn-sm btn-outline-danger" onClick={() => remove(o)}>Remove</button>}
              </div>
            </div>;
          })}
        </div>
        <small className="text-muted d-block mt-2">🔒 Officer posts (DC, Executive Engineer, Block Officers) are permanent — when the post holder changes, edit the name and reset the password. Roles are fixed to each post.</small>
      </div>
    </div>
  </div>;
}

/* ---------------- Footer ---------------- */

function Footer() {
  return <footer>
    <div className="tricolor-bar" aria-hidden="true"><span /><span /><span /></div>
    <div className="container footer-body">
      <div className="row g-4">
        <div className="col-md-5">
          <strong className="footer-title">Mission Road Geo-Tagging · Pakur</strong>
          <p className="small mb-0">Contents owned, updated and maintained by District Administration, Pakur, Government of Jharkhand.</p>
        </div>
        <div className="col-md-4">
          <strong className="footer-title">Quick Links</strong>
          <div className="footer-links">
            <a href="#/about">About the Mission</a>
            <a href="#/map">Project Map</a>
            <a href="#/projects">Track Projects</a>
            <a href="#/reports">Block-wise Reports</a>
            <a href="#/login">Official Login</a>
          </div>
        </div>
        <div className="col-md-3">
          <strong className="footer-title">Contact</strong>
          <p className="small mb-0">District Informatics Office<br />Collectorate, Pakur — 816107<br />Jharkhand</p>
        </div>
      </div>
      <hr />
      <div className="d-flex justify-content-between flex-wrap gap-2 small">
        <span>© 2026 District Administration, Pakur</span>
        <span>Visitors: 1,04,382</span>
      </div>
    </div>
  </footer>;
}
