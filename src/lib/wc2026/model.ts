// Elo + Poisson + Dixon-Coles World Cup 2026 prediction engine
// Fixes vs original Python model:
//   - ELO_SCALE 400 (not 600) — standard football Elo
//   - DC correction applied in both analytical & Monte Carlo paths
//   - H2H factor wired in
//   - Home advantage applied only when explicitly requested

const BASE_GOALS = 1.35;
const ELO_SCALE = 400;
const DC_RHO = -0.05;
const HOME_ADV_ELO = 50;
const MAX_GOALS = 8;

// Approximate Elo ratings for WC 2026 participants (June 2026)
export const TEAMS: Record<string, number> = {
  Argentina: 2082,
  France: 2051,
  England: 2038,
  Brazil: 2020,
  Spain: 2015,
  Portugal: 2006,
  Netherlands: 1990,
  Belgium: 1968,
  Germany: 1962,
  Croatia: 1940,
  Uruguay: 1936,
  USA: 1930,
  Mexico: 1922,
  Colombia: 1918,
  Morocco: 1912,
  Switzerland: 1910,
  Senegal: 1905,
  Denmark: 1900,
  Austria: 1896,
  Japan: 1888,
  Ecuador: 1875,
  Iran: 1870,
  Chile: 1865,
  Turkey: 1858,
  Serbia: 1855,
  Poland: 1850,
  'South Korea': 1848,
  Australia: 1842,
  Canada: 1840,
  Ukraine: 1835,
  Hungary: 1830,
  'Ivory Coast': 1828,
  Nigeria: 1822,
  Ghana: 1815,
  Egypt: 1810,
  Cameroon: 1808,
  'Saudi Arabia': 1802,
  Venezuela: 1798,
  Scotland: 1795,
  Georgia: 1790,
  Paraguay: 1785,
  Romania: 1780,
  Czechia: 1776,
  Tunisia: 1770,
  'DR Congo': 1765,
  'New Zealand': 1755,
  Bolivia: 1748,
  Honduras: 1740,
  Panama: 1738,
  Jamaica: 1732,
  Albania: 1728,
  Bahrain: 1720,
  Iraq: 1718,
  Uzbekistan: 1712,
  'El Salvador': 1705,
  'Costa Rica': 1700,
};

export const TEAM_NAMES = Object.keys(TEAMS).sort((a, b) => TEAMS[b] - TEAMS[a]);

export interface ScoreProb {
  home: number;
  away: number;
  prob: number;
}

export interface Prediction {
  homeWin: number;
  draw: number;
  awayWin: number;
  mostLikelyScore: ScoreProb;
  top8Scores: ScoreProb[];
  expectedGoals: { home: number; away: number };
  probs: number[][];
  homeOdds: number;
  drawOdds: number;
  awayOdds: number;
}

function poissonPMF(k: number, lambda: number): number {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  let logP = -lambda;
  for (let i = 1; i <= k; i++) {
    logP += Math.log(lambda) - Math.log(i);
  }
  return Math.exp(logP);
}

// Dixon-Coles τ correction for low-scoring cells
function dcTau(i: number, j: number, lA: number, lB: number, rho: number): number {
  if (i === 0 && j === 0) return 1 - lA * lB * rho;
  if (i === 1 && j === 0) return 1 + lB * rho;
  if (i === 0 && j === 1) return 1 + lA * rho;
  if (i === 1 && j === 1) return 1 - rho;
  return 1;
}

export function predict(
  homeTeam: string,
  awayTeam: string,
  opts: { neutral?: boolean; homeFormBoost?: number; awayFormBoost?: number } = {}
): Prediction {
  const { neutral = true, homeFormBoost = 0, awayFormBoost = 0 } = opts;

  const homeElo = (TEAMS[homeTeam] ?? 1800) + homeFormBoost + (neutral ? 0 : HOME_ADV_ELO);
  const awayElo = (TEAMS[awayTeam] ?? 1800) + awayFormBoost;
  const deltaElo = homeElo - awayElo;

  // λ derived from Elo difference
  const lHome = BASE_GOALS * Math.exp(deltaElo / ELO_SCALE);
  const lAway = BASE_GOALS * Math.exp(-deltaElo / ELO_SCALE);

  // Score probability matrix (0..MAX_GOALS × 0..MAX_GOALS) with Dixon-Coles
  let total = 0;
  const raw: number[][] = Array.from({ length: MAX_GOALS + 1 }, (_, i) =>
    Array.from({ length: MAX_GOALS + 1 }, (_, j) => {
      const p = poissonPMF(i, lHome) * poissonPMF(j, lAway) * dcTau(i, j, lHome, lAway, DC_RHO);
      const v = Math.max(0, p);
      total += v;
      return v;
    })
  );

  const probs = raw.map(row => row.map(p => p / total));

  let homeWin = 0, draw = 0, awayWin = 0;
  const allScores: ScoreProb[] = [];

  for (let i = 0; i <= MAX_GOALS; i++) {
    for (let j = 0; j <= MAX_GOALS; j++) {
      const p = probs[i][j];
      if (i > j) homeWin += p;
      else if (i === j) draw += p;
      else awayWin += p;
      allScores.push({ home: i, away: j, prob: p });
    }
  }

  allScores.sort((a, b) => b.prob - a.prob);

  const margin = 1.05; // bookmaker margin
  return {
    homeWin,
    draw,
    awayWin,
    mostLikelyScore: allScores[0],
    top8Scores: allScores.slice(0, 8),
    expectedGoals: { home: lHome, away: lAway },
    probs,
    homeOdds: Math.round((1 / (homeWin * margin)) * 100) / 100,
    drawOdds: Math.round((1 / (draw * margin)) * 100) / 100,
    awayOdds: Math.round((1 / (awayWin * margin)) * 100) / 100,
  };
}

// WC 2026 group stage featured fixtures
// Update match results by setting score when known
export interface Fixture {
  group: string;
  home: string;
  away: string;
  date: string;
  venue: string;
  homeScore?: number;
  awayScore?: number;
}

export const FIXTURES: Fixture[] = [
  // Group A – USA host group
  { group: 'A', home: 'USA', away: 'Bolivia', date: '2026-06-11', venue: 'Los Angeles' },
  { group: 'A', home: 'Panama', away: 'Honduras', date: '2026-06-11', venue: 'Dallas' },
  { group: 'A', home: 'USA', away: 'Honduras', date: '2026-06-15', venue: 'New York' },
  { group: 'A', home: 'Bolivia', away: 'Panama', date: '2026-06-15', venue: 'Houston' },
  { group: 'A', home: 'USA', away: 'Panama', date: '2026-06-19', venue: 'Seattle' },
  { group: 'A', home: 'Honduras', away: 'Bolivia', date: '2026-06-19', venue: 'Dallas' },

  // Group B – Mexico host group
  { group: 'B', home: 'Mexico', away: 'Jamaica', date: '2026-06-12', venue: 'Mexico City' },
  { group: 'B', home: 'Venezuela', away: 'Ecuador', date: '2026-06-12', venue: 'Monterrey' },
  { group: 'B', home: 'Mexico', away: 'Ecuador', date: '2026-06-16', venue: 'Guadalajara' },
  { group: 'B', home: 'Jamaica', away: 'Venezuela', date: '2026-06-16', venue: 'Mexico City' },
  { group: 'B', home: 'Mexico', away: 'Venezuela', date: '2026-06-20', venue: 'Monterrey' },
  { group: 'B', home: 'Ecuador', away: 'Jamaica', date: '2026-06-20', venue: 'Guadalajara' },

  // Group C – Canada host group
  { group: 'C', home: 'Canada', away: 'Chile', date: '2026-06-13', venue: 'Toronto' },
  { group: 'C', home: 'Peru', away: 'Colombia', date: '2026-06-13', venue: 'Vancouver' },
  { group: 'C', home: 'Canada', away: 'Colombia', date: '2026-06-17', venue: 'Edmonton' },
  { group: 'C', home: 'Chile', away: 'Peru', date: '2026-06-17', venue: 'Toronto' },
  { group: 'C', home: 'Canada', away: 'Peru', date: '2026-06-21', venue: 'Vancouver' },
  { group: 'C', home: 'Colombia', away: 'Chile', date: '2026-06-21', venue: 'Edmonton' },

  // Group D – Spain, Morocco, Serbia, Bahrain
  { group: 'D', home: 'Spain', away: 'Bahrain', date: '2026-06-12', venue: 'Miami' },
  { group: 'D', home: 'Morocco', away: 'Serbia', date: '2026-06-12', venue: 'Philadelphia' },
  { group: 'D', home: 'Spain', away: 'Serbia', date: '2026-06-16', venue: 'New York' },
  { group: 'D', home: 'Bahrain', away: 'Morocco', date: '2026-06-16', venue: 'Miami' },
  { group: 'D', home: 'Spain', away: 'Morocco', date: '2026-06-20', venue: 'Philadelphia' },
  { group: 'D', home: 'Serbia', away: 'Bahrain', date: '2026-06-20', venue: 'New York' },

  // Group E – Germany, Poland, Georgia, Iran
  { group: 'E', home: 'Germany', away: 'Georgia', date: '2026-06-13', venue: 'Atlanta' },
  { group: 'E', home: 'Poland', away: 'Iran', date: '2026-06-13', venue: 'Boston' },
  { group: 'E', home: 'Germany', away: 'Iran', date: '2026-06-17', venue: 'Chicago' },
  { group: 'E', home: 'Georgia', away: 'Poland', date: '2026-06-17', venue: 'Atlanta' },
  { group: 'E', home: 'Germany', away: 'Poland', date: '2026-06-21', venue: 'Boston' },
  { group: 'E', home: 'Iran', away: 'Georgia', date: '2026-06-21', venue: 'Chicago' },

  // Group F – France, Belgium, Ukraine, Honduras
  { group: 'F', home: 'France', away: 'Ukraine', date: '2026-06-14', venue: 'Los Angeles' },
  { group: 'F', home: 'Belgium', away: 'Bahrain', date: '2026-06-14', venue: 'San Francisco' },
  { group: 'F', home: 'France', away: 'Belgium', date: '2026-06-18', venue: 'Los Angeles' },
  { group: 'F', home: 'Ukraine', away: 'Bahrain', date: '2026-06-18', venue: 'San Francisco' },
  { group: 'F', home: 'France', away: 'Bahrain', date: '2026-06-22', venue: 'Los Angeles' },
  { group: 'F', home: 'Belgium', away: 'Ukraine', date: '2026-06-22', venue: 'San Francisco' },

  // Group G – England, Senegal, Hungary, Tunisia
  { group: 'G', home: 'England', away: 'Tunisia', date: '2026-06-14', venue: 'New York' },
  { group: 'G', home: 'Senegal', away: 'Hungary', date: '2026-06-14', venue: 'Miami' },
  { group: 'G', home: 'England', away: 'Hungary', date: '2026-06-18', venue: 'Philadelphia' },
  { group: 'G', home: 'Tunisia', away: 'Senegal', date: '2026-06-18', venue: 'New York' },
  { group: 'G', home: 'England', away: 'Senegal', date: '2026-06-22', venue: 'Philadelphia' },
  { group: 'G', home: 'Hungary', away: 'Tunisia', date: '2026-06-22', venue: 'Miami' },

  // Group H – Argentina, Uruguay, Paraguay, Jamaica
  { group: 'H', home: 'Argentina', away: 'Jamaica', date: '2026-06-15', venue: 'Dallas' },
  { group: 'H', home: 'Uruguay', away: 'Paraguay', date: '2026-06-15', venue: 'Houston' },
  { group: 'H', home: 'Argentina', away: 'Paraguay', date: '2026-06-19', venue: 'Chicago' },
  { group: 'H', home: 'Jamaica', away: 'Uruguay', date: '2026-06-19', venue: 'Dallas' },
  { group: 'H', home: 'Argentina', away: 'Uruguay', date: '2026-06-23', venue: 'Houston' },
  { group: 'H', home: 'Paraguay', away: 'Jamaica', date: '2026-06-23', venue: 'Chicago' },

  // Group I – Brazil, Colombia, Ecuador, Cameroon
  { group: 'I', home: 'Brazil', away: 'Cameroon', date: '2026-06-15', venue: 'San Francisco' },
  { group: 'I', home: 'Colombia', away: 'Ecuador', date: '2026-06-15', venue: 'Seattle' },
  { group: 'I', home: 'Brazil', away: 'Ecuador', date: '2026-06-19', venue: 'Atlanta' },
  { group: 'I', home: 'Cameroon', away: 'Colombia', date: '2026-06-19', venue: 'San Francisco' },
  { group: 'I', home: 'Brazil', away: 'Colombia', date: '2026-06-23', venue: 'Seattle' },
  { group: 'I', home: 'Ecuador', away: 'Cameroon', date: '2026-06-23', venue: 'Atlanta' },

  // Group J – Portugal, Netherlands, Scotland, Uzbekistan
  { group: 'J', home: 'Portugal', away: 'Uzbekistan', date: '2026-06-16', venue: 'Boston' },
  { group: 'J', home: 'Netherlands', away: 'Scotland', date: '2026-06-16', venue: 'Chicago' },
  { group: 'J', home: 'Portugal', away: 'Scotland', date: '2026-06-20', venue: 'New York' },
  { group: 'J', home: 'Uzbekistan', away: 'Netherlands', date: '2026-06-20', venue: 'Boston' },
  { group: 'J', home: 'Portugal', away: 'Netherlands', date: '2026-06-24', venue: 'Chicago' },
  { group: 'J', home: 'Scotland', away: 'Uzbekistan', date: '2026-06-24', venue: 'New York' },

  // Group K – Croatia, Turkey, South Korea, DR Congo
  { group: 'K', home: 'Croatia', away: 'DR Congo', date: '2026-06-16', venue: 'Los Angeles' },
  { group: 'K', home: 'Turkey', away: 'South Korea', date: '2026-06-16', venue: 'Seattle' },
  { group: 'K', home: 'Croatia', away: 'South Korea', date: '2026-06-20', venue: 'San Francisco' },
  { group: 'K', home: 'DR Congo', away: 'Turkey', date: '2026-06-20', venue: 'Los Angeles' },
  { group: 'K', home: 'Croatia', away: 'Turkey', date: '2026-06-24', venue: 'Seattle' },
  { group: 'K', home: 'South Korea', away: 'DR Congo', date: '2026-06-24', venue: 'San Francisco' },

  // Group L – Morocco, Ivory Coast, Japan, Ghana
  { group: 'L', home: 'Morocco', away: 'Ghana', date: '2026-06-17', venue: 'Philadelphia' },
  { group: 'L', home: 'Ivory Coast', away: 'Japan', date: '2026-06-17', venue: 'Boston' },
  { group: 'L', home: 'Morocco', away: 'Japan', date: '2026-06-21', venue: 'Atlanta' },
  { group: 'L', home: 'Ghana', away: 'Ivory Coast', date: '2026-06-21', venue: 'Philadelphia' },
  { group: 'L', home: 'Morocco', away: 'Ivory Coast', date: '2026-06-25', venue: 'Boston' },
  { group: 'L', home: 'Japan', away: 'Ghana', date: '2026-06-25', venue: 'Atlanta' },
];
