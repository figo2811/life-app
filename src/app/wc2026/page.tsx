'use client';

import { useState, useMemo } from 'react';
import { predict, TEAM_NAMES, FIXTURES, TEAMS, type Prediction, type Fixture } from '@/lib/wc2026/model';

const TODAY = new Date().toISOString().slice(0, 10);

// ─── helpers ───────────────────────────────────────────────────────────────

function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

function heatColor(prob: number, max: number): string {
  const t = max > 0 ? Math.sqrt(prob / max) : 0;
  const r = Math.round(255 * t);
  const g = Math.round(80 + 80 * (1 - t));
  return `rgb(${r},${g},50)`;
}

// ─── score heatmap 0-4 × 0-4 ──────────────────────────────────────────────

function ScoreMatrix({ probs, homeTeam, awayTeam }: { probs: number[][]; homeTeam: string; awayTeam: string }) {
  const RANGE = 5;
  const maxP = Math.max(...probs.slice(0, RANGE).flatMap(r => r.slice(0, RANGE)));

  return (
    <div className="overflow-x-auto">
      <div className="inline-block min-w-full">
        <div className="mb-1 ml-10 flex">
          {Array.from({ length: RANGE }, (_, j) => (
            <div key={j} className="w-12 text-center text-xs font-medium text-gray-400">{j}</div>
          ))}
        </div>
        {Array.from({ length: RANGE }, (_, i) => (
          <div key={i} className="flex items-center">
            <div className="w-10 text-right pr-2 text-xs font-medium text-gray-400">{i}</div>
            {Array.from({ length: RANGE }, (_, j) => {
              const p = probs[i]?.[j] ?? 0;
              return (
                <div
                  key={j}
                  className="w-12 h-10 flex items-center justify-center rounded text-xs font-semibold text-white m-0.5 transition-all"
                  style={{ backgroundColor: heatColor(p, maxP) }}
                  title={`${i}-${j}: ${pct(p)}`}
                >
                  {(p * 100).toFixed(1)}
                </div>
              );
            })}
          </div>
        ))}
        <div className="mt-1 flex items-center gap-6 pl-10">
          <span className="text-xs text-gray-400">← {awayTeam} 进球数 →</span>
        </div>
        <div className="mt-0.5 pl-10 text-xs text-gray-400">{homeTeam} 进球数 (纵轴)</div>
      </div>
    </div>
  );
}

// ─── prediction result card ───────────────────────────────────────────────

function PredictionResult({ result, homeTeam, awayTeam }: { result: Prediction; homeTeam: string; awayTeam: string }) {
  const { mostLikelyScore, top8Scores, homeWin, draw, awayWin, expectedGoals, homeOdds, drawOdds, awayOdds } = result;

  return (
    <div className="space-y-5">
      {/* Most likely score */}
      <div className="rounded-2xl bg-gradient-to-br from-green-900 to-green-700 p-6 text-white text-center shadow-lg">
        <p className="text-sm font-medium text-green-300 mb-3 tracking-widest uppercase">最可能比分</p>
        <div className="flex items-center justify-center gap-6">
          <div className="text-right">
            <p className="text-sm font-medium text-green-200 truncate max-w-[100px]">{homeTeam}</p>
            <p className="text-7xl font-black tabular-nums leading-none mt-1">{mostLikelyScore.home}</p>
          </div>
          <div className="text-3xl font-bold text-green-400">−</div>
          <div className="text-left">
            <p className="text-sm font-medium text-green-200 truncate max-w-[100px]">{awayTeam}</p>
            <p className="text-7xl font-black tabular-nums leading-none mt-1">{mostLikelyScore.away}</p>
          </div>
        </div>
        <p className="mt-4 text-lg font-semibold text-green-100">概率 {pct(mostLikelyScore.prob)}</p>
      </div>

      {/* Win/Draw/Loss bar */}
      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <p className="text-xs font-medium text-gray-400 mb-3 uppercase tracking-wide">胜负赔率</p>
        <div className="flex rounded-full overflow-hidden h-7 text-xs font-semibold">
          <div className="flex items-center justify-center text-white bg-blue-500 transition-all" style={{ width: pct(homeWin) }}>
            {homeWin > 0.12 && pct(homeWin)}
          </div>
          <div className="flex items-center justify-center text-white bg-gray-400 transition-all" style={{ width: pct(draw) }}>
            {draw > 0.1 && pct(draw)}
          </div>
          <div className="flex items-center justify-center text-white bg-red-500 transition-all" style={{ width: pct(awayWin) }}>
            {awayWin > 0.12 && pct(awayWin)}
          </div>
        </div>
        <div className="mt-2 flex justify-between text-xs text-gray-500">
          <span className="text-blue-600 font-semibold">{homeTeam} 胜 {pct(homeWin)}</span>
          <span className="text-gray-500">平 {pct(draw)}</span>
          <span className="text-red-500 font-semibold">{awayTeam} 胜 {pct(awayWin)}</span>
        </div>
        <div className="mt-3 flex justify-between text-center">
          {[
            { label: `${homeTeam} 胜`, val: homeOdds, color: 'text-blue-600' },
            { label: '平', val: drawOdds, color: 'text-gray-500' },
            { label: `${awayTeam} 胜`, val: awayOdds, color: 'text-red-500' },
          ].map(({ label, val, color }) => (
            <div key={label} className="flex-1">
              <p className="text-xs text-gray-400">{label}</p>
              <p className={`text-lg font-bold ${color}`}>{val}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Top scorelines */}
      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <p className="text-xs font-medium text-gray-400 mb-3 uppercase tracking-wide">高概率比分</p>
        <div className="grid grid-cols-2 gap-2">
          {top8Scores.map((s, idx) => (
            <div
              key={idx}
              className={`flex items-center justify-between rounded-xl px-3 py-2 ${idx === 0 ? 'bg-green-50 border border-green-200' : 'bg-gray-50'}`}
            >
              <span className="font-bold text-gray-800 text-sm">{s.home} – {s.away}</span>
              <span className={`text-xs font-semibold ${idx === 0 ? 'text-green-600' : 'text-gray-500'}`}>
                {pct(s.prob)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Expected goals + Elo */}
      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <p className="text-xs font-medium text-gray-400 mb-3 uppercase tracking-wide">模型参数</p>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-gray-400 text-xs">期望进球</p>
            <p className="font-semibold text-gray-800">{expectedGoals.home.toFixed(2)} vs {expectedGoals.away.toFixed(2)}</p>
          </div>
          <div>
            <p className="text-gray-400 text-xs">Elo 评分</p>
            <p className="font-semibold text-gray-800">{TEAMS[homeTeam] ?? '?'} vs {TEAMS[awayTeam] ?? '?'}</p>
          </div>
        </div>
      </div>

      {/* Score matrix */}
      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <p className="text-xs font-medium text-gray-400 mb-3 uppercase tracking-wide">比分概率矩阵（%）</p>
        <ScoreMatrix probs={result.probs} homeTeam={homeTeam} awayTeam={awayTeam} />
      </div>
    </div>
  );
}

// ─── fixture card ──────────────────────────────────────────────────────────

function FixtureCard({ fixture }: { fixture: Fixture }) {
  const [open, setOpen] = useState(false);
  const result = useMemo(
    () => predict(fixture.home, fixture.away, { neutral: true }),
    [fixture.home, fixture.away]
  );
  const { mostLikelyScore, homeWin, draw, awayWin } = result;
  const hasResult = fixture.homeScore !== undefined;

  return (
    <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
      <button
        className="w-full px-4 py-4 flex items-center gap-3 hover:bg-gray-50 transition-colors"
        onClick={() => setOpen(v => !v)}
      >
        <span className="text-xs font-bold text-gray-400 w-6">G{fixture.group}</span>
        <div className="flex-1 flex items-center justify-between min-w-0">
          <span className="font-semibold text-gray-800 text-sm truncate">{fixture.home}</span>
          <div className="flex items-center gap-2 mx-3 flex-shrink-0">
            {hasResult ? (
              <span className="text-base font-black text-gray-900 tabular-nums">
                {fixture.homeScore} – {fixture.awayScore}
              </span>
            ) : (
              <span className="text-sm font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-full tabular-nums">
                {mostLikelyScore.home}–{mostLikelyScore.away}
              </span>
            )}
          </div>
          <span className="font-semibold text-gray-800 text-sm truncate text-right">{fixture.away}</span>
        </div>
        <svg
          className={`h-4 w-4 text-gray-300 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none" stroke="currentColor" viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Win bar always visible */}
      <div className="px-4 pb-3 flex gap-1 items-center text-[11px] text-gray-400">
        <div className="flex flex-1 rounded-full overflow-hidden h-1.5">
          <div className="bg-blue-400" style={{ width: pct(homeWin) }} />
          <div className="bg-gray-300" style={{ width: pct(draw) }} />
          <div className="bg-red-400" style={{ width: pct(awayWin) }} />
        </div>
        <span className="ml-2 text-blue-500 font-medium">{pct(homeWin)}</span>
        <span>/</span>
        <span>{pct(draw)}</span>
        <span>/</span>
        <span className="text-red-500 font-medium">{pct(awayWin)}</span>
        <span className="ml-2 text-gray-300">·</span>
        <span>{fixture.venue}</span>
      </div>

      {open && (
        <div className="border-t border-gray-50 px-4 py-4">
          <PredictionResult result={result} homeTeam={fixture.home} awayTeam={fixture.away} />
        </div>
      )}
    </div>
  );
}

// ─── main page ────────────────────────────────────────────────────────────

export default function WC2026Page() {
  const [homeTeam, setHomeTeam] = useState('Argentina');
  const [awayTeam, setAwayTeam] = useState('France');
  const [neutral, setNeutral] = useState(true);
  const [activeTab, setActiveTab] = useState<'predict' | 'today' | 'all'>('today');

  const customResult = useMemo(
    () => predict(homeTeam, awayTeam, { neutral }),
    [homeTeam, awayTeam, neutral]
  );

  const todayFixtures = useMemo(() => FIXTURES.filter(f => f.date === TODAY), []);
  const groupedFixtures = useMemo(() => {
    const map: Record<string, Fixture[]> = {};
    for (const f of FIXTURES) {
      (map[f.group] ??= []).push(f);
    }
    return map;
  }, []);

  const swap = () => {
    setHomeTeam(awayTeam);
    setAwayTeam(homeTeam);
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-gray-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <div>
            <h1 className="text-xl font-black text-gray-900">⚽ 世界杯 2026</h1>
            <p className="text-xs text-gray-400 mt-0.5">Elo · Poisson · Dixon-Coles</p>
          </div>
          <a href="/" className="text-xs text-gray-400 hover:text-gray-600 transition-colors">← 生命罗盘</a>
        </div>

        {/* Tabs */}
        <div className="mx-auto flex max-w-3xl px-4 pb-0 gap-1">
          {(['today', 'predict', 'all'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-all ${
                activeTab === tab
                  ? 'bg-white border-x border-t border-gray-100 text-gray-900 shadow-sm'
                  : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              {tab === 'today' ? '今日赛程' : tab === 'predict' ? '自定义预测' : '全部赛程'}
            </button>
          ))}
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-6 space-y-4">

        {/* Today's fixtures */}
        {activeTab === 'today' && (
          <>
            {todayFixtures.length === 0 ? (
              <div className="rounded-2xl bg-white border border-gray-100 p-10 text-center text-gray-400 shadow-sm">
                <p className="text-4xl mb-3">📅</p>
                <p className="font-semibold text-gray-600">今日暂无赛程</p>
                <p className="text-sm mt-1">切换到「全部赛程」查看所有比赛预测</p>
              </div>
            ) : (
              todayFixtures.map((f, i) => <FixtureCard key={i} fixture={f} />)
            )}
          </>
        )}

        {/* Custom predictor */}
        {activeTab === 'predict' && (
          <>
            <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <label className="text-xs font-medium text-gray-400 mb-1 block">主队</label>
                  <select
                    value={homeTeam}
                    onChange={e => setHomeTeam(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400"
                  >
                    {TEAM_NAMES.map(t => (
                      <option key={t} value={t}>{t} ({TEAMS[t]})</option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={swap}
                  className="mt-5 flex-shrink-0 rounded-full w-9 h-9 flex items-center justify-center border border-gray-200 text-gray-400 hover:bg-gray-50 transition-colors"
                >
                  ⇄
                </button>

                <div className="flex-1">
                  <label className="text-xs font-medium text-gray-400 mb-1 block">客队</label>
                  <select
                    value={awayTeam}
                    onChange={e => setAwayTeam(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400"
                  >
                    {TEAM_NAMES.map(t => (
                      <option key={t} value={t}>{t} ({TEAMS[t]})</option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 mt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={neutral}
                  onChange={e => setNeutral(e.target.checked)}
                  className="rounded"
                />
                <span className="text-sm text-gray-600">中立场地（世界杯均为中立场）</span>
              </label>
            </div>

            <PredictionResult result={customResult} homeTeam={homeTeam} awayTeam={awayTeam} />
          </>
        )}

        {/* All fixtures by group */}
        {activeTab === 'all' && (
          Object.entries(groupedFixtures)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([group, fixtures]) => (
              <div key={group}>
                <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1 mb-2">
                  小组 {group}
                </h2>
                <div className="space-y-2">
                  {fixtures.map((f, i) => <FixtureCard key={i} fixture={f} />)}
                </div>
              </div>
            ))
        )}
      </div>
    </div>
  );
}
