import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { calibrate, measurePolygon, polylineLength, type Pt } from '@plinthwise/engine';
import { db } from './db';
import { formatNumber } from './display';

type ToolMode = 'calibrate' | 'polygon' | 'line' | 'count';

type Measurement = {
  id: string;
  label: string;
  kind: 'area' | 'length' | 'count';
  points: Pt[];
  value: number;
  unit: string;
};

const CANVAS_W = 860;
const CANVAS_H = 500;
const M_PER_FT = 0.3048;

export function Takeoff() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projects = useLiveQuery(
    () => db.projects.orderBy('updatedAt').reverse().filter(p => !p.deletedAt).toArray(),
    [],
  );
  const [projectId, setProjectId] = useState(searchParams.get('project') || '');
  const [mode, setMode] = useState<ToolMode>('polygon');
  const [unitSystem, setUnitSystem] = useState<'ft' | 'm'>('ft');
  const [metresPerPixel, setMetresPerPixel] = useState<number>(40 * M_PER_FT / 520); // default matches sample 40'-0" line
  const [calibDistance, setCalibDistance] = useState('40');
  const [draftPoints, setDraftPoints] = useState<Pt[]>([]);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  const [usingSample, setUsingSample] = useState(true);
  const [labelInput, setLabelInput] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectedProject = projects?.find(p => p.id === projectId) ?? projects?.[0];

  // Render blueprint + annotations onto canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // Background
    ctx.fillStyle = '#0d1522';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Blueprint grid
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= CANVAS_W; x += 26) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CANVAS_H); ctx.stroke();
    }
    for (let y = 0; y <= CANVAS_H; y += 26) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CANVAS_W, y); ctx.stroke();
    }

    if (bgImage) {
      const scale = Math.min(CANVAS_W / bgImage.width, CANVAS_H / bgImage.height);
      const dw = bgImage.width * scale;
      const dh = bgImage.height * scale;
      ctx.drawImage(bgImage, (CANVAS_W - dw) / 2, (CANVAS_H - dh) / 2, dw, dh);
    } else if (usingSample) {
      // Sample Villa Blueprint
      ctx.strokeStyle = '#ffcc00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(170, 56); ctx.lineTo(690, 56);
      ctx.moveTo(170, 48); ctx.lineTo(170, 64);
      ctx.moveTo(690, 48); ctx.lineTo(690, 64);
      ctx.stroke();

      ctx.fillStyle = '#ffcc00';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText("40' - 0\" (DIMENSION LINE FOR CALIBRATION)", 430, 44);

      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(170, 82, 520, 360);
      // Room partitions
      ctx.beginPath();
      ctx.moveTo(410, 82); ctx.lineTo(410, 442);
      ctx.moveTo(170, 262); ctx.lineTo(410, 262);
      ctx.moveTo(410, 232); ctx.lineTo(690, 232);
      ctx.moveTo(545, 232); ctx.lineTo(545, 442);
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText("LIVING & DINING (24' × 18')", 290, 175);
      ctx.fillText("MASTER BEDROOM (18' × 16')", 550, 160);
      ctx.fillText("BEDROOM 2 (14' × 12')", 290, 355);
      ctx.fillText('KITCHEN', 478, 338);
      ctx.fillText('BATH', 618, 338);
    }

    // Draw saved measurements
    for (const m of measurements) {
      if (m.kind === 'count') {
        ctx.fillStyle = '#ffcc00';
        for (const pt of m.points) {
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2); ctx.fill();
        }
        continue;
      }
      ctx.strokeStyle = m.kind === 'area' ? '#ffcc00' : '#38bdf8';
      ctx.fillStyle = 'rgba(255, 204, 0, 0.18)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      m.points.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      if (m.kind === 'area') {
        ctx.closePath();
        ctx.fill();
      }
      ctx.stroke();
    }

    // Draw active draft points
    if (draftPoints.length > 0) {
      ctx.strokeStyle = mode === 'calibrate' ? '#fb7185' : '#ffcc00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      draftPoints.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.fillStyle = '#ffcc00';
      for (const pt of draftPoints) {
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }, [bgImage, usingSample, measurements, draftPoints, mode]);

  function getCanvasPoint(e: React.MouseEvent<HTMLCanvasElement>): Pt {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  }

  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const pt = getCanvasPoint(e);
    if (mode === 'calibrate') {
      const next = [...draftPoints, pt];
      if (next.length === 2) {
        const realDist = Number(calibDistance) || 10;
        const realM = unitSystem === 'ft' ? realDist * M_PER_FT : realDist;
        const mpp = calibrate(next[0]!, next[1]!, realM);
        if (mpp > 0) setMetresPerPixel(mpp);
        setDraftPoints([]);
        setMode('polygon');
      } else {
        setDraftPoints(next);
      }
      return;
    }

    if (mode === 'count') {
      const label = labelInput.trim() || `Count Group ${measurements.length + 1}`;
      setMeasurements(prev => {
        const existing = prev.find(m => m.kind === 'count' && m.label === label);
        if (existing) {
          const pts = [...existing.points, pt];
          return prev.map(m => (m.id === existing.id ? { ...m, points: pts, value: pts.length } : m));
        }
        return [...prev, { id: crypto.randomUUID(), label, kind: 'count', points: [pt], value: 1, unit: 'nos' }];
      });
      return;
    }

    setDraftPoints(prev => [...prev, pt]);
  }

  function finishShape() {
    if (mode === 'polygon' && draftPoints.length >= 3) {
      const measured = measurePolygon(draftPoints, metresPerPixel);
      const val = unitSystem === 'ft' ? measured.areaM2 / (M_PER_FT * M_PER_FT) : measured.areaM2;
      setMeasurements(prev => [
        ...prev,
        {
          id: crypto.randomUUID(),
          label: labelInput.trim() || `Area ${prev.length + 1}`,
          kind: 'area',
          points: draftPoints,
          value: Math.round(val * 100) / 100,
          unit: unitSystem === 'ft' ? 'sq ft' : 'm²',
        },
      ]);
      setDraftPoints([]);
      setLabelInput('');
    } else if (mode === 'line' && draftPoints.length >= 2) {
      const pxLen = polylineLength(draftPoints, false);
      const lenM = pxLen * metresPerPixel;
      const val = unitSystem === 'ft' ? lenM / M_PER_FT : lenM;
      setMeasurements(prev => [
        ...prev,
        {
          id: crypto.randomUUID(),
          label: labelInput.trim() || `Linear Run ${prev.length + 1}`,
          kind: 'length',
          points: draftPoints,
          value: Math.round(val * 100) / 100,
          unit: unitSystem === 'ft' ? 'ft' : 'm',
        },
      ]);
      setDraftPoints([]);
      setLabelInput('');
    }
  }

  function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      setBgImage(img);
      setUsingSample(false);
      setMeasurements([]);
      setDraftPoints([]);
      setMode('calibrate');
    };
    img.src = URL.createObjectURL(file);
  }

  function exportCsv() {
    const rows = [
      ['Label', 'Type', 'Measured Quantity', 'Unit'],
      ...measurements.map(m => [m.label, m.kind, String(m.value), m.unit]),
    ];
    const csv = rows.map(r => r.map(v => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plinthwise_drawing_takeoff.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const pxPerUnit = metresPerPixel > 0 ? (unitSystem === 'ft' ? M_PER_FT / metresPerPixel : 1 / metresPerPixel) : 0;

  return (
    <section className="panel takeoff-page" aria-labelledby="takeoff-title">
      <div className="section-head">
        <div>
          <h1 id="takeoff-title">Drawing Takeoff (CAD)</h1>
          <p>Calibrate any architectural floor plan, trace areas & walls, and push quantities straight to your estimate.</p>
        </div>
        <div className="takeoff-top-actions">
          <label className="button btn-sm" style={{ cursor: 'pointer' }}>
            Upload Plan (Image)
            <input type="file" accept="image/*" onChange={handleUpload} hidden />
          </label>
          <button
            type="button"
            className="button btn-sm"
            onClick={() => { setBgImage(null); setUsingSample(true); setMetresPerPixel(40 * M_PER_FT / 520); }}
          >
            Load Sample Villa Plan
          </button>
          {measurements.length > 0 && (
            <button type="button" className="button primary btn-sm" onClick={exportCsv}>
              Export CSV
            </button>
          )}
        </div>
      </div>

      <div className="takeoff-toolbar">
        <div className="whole-house-floors" role="group" aria-label="Measurement tool">
          {(
            [
              ['calibrate', 'Calibrate Scale'],
              ['polygon', 'Area Polygon'],
              ['line', 'Linear Run'],
              ['count', 'Count Stamp'],
            ] as [ToolMode, string][]
          ).map(([m, title]) => (
            <button
              key={m}
              type="button"
              className={`button btn-sm ${mode === m ? 'primary' : ''}`}
              onClick={() => { setMode(m); setDraftPoints([]); }}
            >
              {title}
            </button>
          ))}
        </div>

        <div className="takeoff-meta-controls">
          <select aria-label="Display unit" value={unitSystem} onChange={e => setUnitSystem(e.target.value as 'ft' | 'm')}>
            <option value="ft">Feet / Sq Ft</option>
            <option value="m">Metres / m²</option>
          </select>
          {mode === 'calibrate' && (
            <input
              aria-label="Known distance"
              inputMode="decimal"
              value={calibDistance}
              onChange={e => setCalibDistance(e.target.value)}
              placeholder={`Distance (${unitSystem})`}
              style={{ width: 110 }}
            />
          )}
          {mode !== 'calibrate' && (
            <input
              aria-label="Measurement label"
              value={labelInput}
              onChange={e => setLabelInput(e.target.value)}
              placeholder="Label (e.g. Living Slab)"
            />
          )}
          {(mode === 'polygon' || mode === 'line') && draftPoints.length >= (mode === 'polygon' ? 3 : 2) && (
            <button type="button" className="button primary btn-sm" onClick={finishShape}>
              Finish Shape ({draftPoints.length} pts)
            </button>
          )}
          <span className="recent-badge">Scale: 1 {unitSystem} = {formatNumber(pxPerUnit, 1)} px</span>
        </div>
      </div>

      <p className="takeoff-hint">
        {mode === 'calibrate'
          ? `Click 2 points on a known dimension line (set to ${calibDistance} ${unitSystem}) to calibrate scale.`
          : mode === 'polygon'
            ? 'Click room/slab corners on the blueprint, then click "Finish Shape" to compute area.'
            : mode === 'line'
              ? 'Click along a wall or pipe run, then click "Finish Shape" to compute total length.'
              : 'Click doors, windows, columns or electrical points to stamp and count them.'}
      </p>

      <div className="takeoff-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onClick={handleCanvasClick}
          className="takeoff-canvas"
        />
      </div>

      <section className="material-summary" aria-label="Sheet takeoff summary">
        <div className="section-head">
          <h2>Sheet Takeoff Summary ({measurements.length})</h2>
          {selectedProject && (
            <div className="takeoff-meta-controls">
              <label htmlFor="takeoff-proj">Push to:</label>
              <select id="takeoff-proj" value={selectedProject.id} onChange={e => setProjectId(e.target.value)}>
                {projects?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          )}
        </div>
        {measurements.length === 0 ? (
          <p className="muted-note">Click on the blueprint above to measure areas, wall runs, or counts.</p>
        ) : (
          <ul className="estimate-lines">
            {measurements.map(m => (
              <li key={m.id}>
                <div className="line-main">
                  <strong>{m.label}</strong>
                  <span className="line-details">{m.kind.toUpperCase()} · {m.points.length} points</span>
                </div>
                <div className="line-money">
                  <strong>{formatNumber(m.value)} {m.unit}</strong>
                </div>
                <div className="line-actions">
                  {selectedProject ? (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => navigate(`/projects/${selectedProject.id}?takeoffQty=${m.value}&takeoffUnit=${encodeURIComponent(m.unit)}&takeoffLabel=${encodeURIComponent(m.label)}`)}
                    >
                      Push to Estimate →
                    </button>
                  ) : (
                    <Link className="text-button" to="/projects">Create project first</Link>
                  )}
                  <button
                    type="button"
                    className="text-button danger"
                    onClick={() => setMeasurements(prev => prev.filter(x => x.id !== m.id))}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
