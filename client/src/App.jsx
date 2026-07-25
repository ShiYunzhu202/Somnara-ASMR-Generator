import { useEffect, useMemo, useRef, useState } from 'react';
import { AdaptiveAudioEngine } from './audioEngine.js';

const initialBio = {
  mode: 'auto', speed: 1, profile: 'stressed', profileLabel: '清醒紧张',
  heartRate: 94, respiration: 20, systolic: 138, diastolic: 88,
  movement: 62, eyeActivity: 58, stress: 86, ambientNoise: 42,
  eeg: { beta: 0.64, alpha: 0.18, theta: 0.11, delta: 0.07 }
};

const initialAnalysis = {
  state: 'HIGH_AROUSAL', stateLabel: '清醒紧张', relaxation: 20,
  sleepLikelihood: 8, reasons: ['等待实时数据']
};

const initialPlan = {
  sceneId: 'initial', masterVolume: 0.31, transitionSec: 4,
  equalizer: { lowPassHz: 5000, highPassHz: 35, lowShelfDb: 0.5, highShelfDb: -1.5 },
  spatial: { roomSize: 0.36, reverbMix: 0.12, baseDistance: 1.5, motionDepth: 0.28, motionSpeed: 0.075, width: 0.41 },
  layers: [], effect: '等待声音策略', rationale: [], engine: '素材检索评分 + 参数化空间编排',
  libraryAssetCount: 28, selectedNames: []
};

const initialLibrary = { version: 0, assetCount: 0, assets: [] };

const PRESET_BUTTONS = [
  ['stressed', '紧张'], ['relaxing', '放松'], ['sleepOnset', '入睡'],
  ['deepSleep', '稳定睡眠'], ['remLike', 'REM-like'], ['disturbed', '干扰']
];

const eegLabels = { beta: 'Beta 清醒', alpha: 'Alpha 放松', theta: 'Theta 困倦', delta: 'Delta 慢波' };
const categoryLabels = { nature: '自然环境', noise: '连续噪声', machine: '机械环境', object: '物体 ASMR', body: '身体节律' };
const movementLabels = { static: '固定声源', drift: '缓慢漂移', orbit: '环绕移动', breathe: '远近呼吸', random: '随机触发' };
const stateLabels = {
  HIGH_AROUSAL: '清醒紧张', RELAXING: '清醒放松', SLEEP_ONSET: '疑似入睡',
  STABLE_SLEEP: '稳定睡眠', REM_LIKE: 'REM-like', DISTURBED: '受到干扰'
};

function send(socket, type, payload) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type, payload }));
}

function Sparkline({ values, min = 0, max = 100 }) {
  const points = values.map((v, i) => {
    const x = values.length <= 1 ? 0 : (i / (values.length - 1)) * 100;
    const y = 34 - ((v - min) / Math.max(1, max - min)) * 30;
    return `${x},${Math.min(34, Math.max(2, y))}`;
  }).join(' ');
  return (
    <svg className="sparkline" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function MetricCard({ label, value, unit, helper, history, range }) {
  return (
    <article className="metric-card">
      <div className="metric-top"><span>{label}</span><small>{helper}</small></div>
      <div className="metric-value">{value}<span>{unit}</span></div>
      {history && <Sparkline values={history} min={range?.[0]} max={range?.[1]} />}
    </article>
  );
}

function Slider({ label, value, min, max, step = 1, unit = '', onChange }) {
  return (
    <label className="slider-row">
      <span><b>{label}</b><output>{value}{unit}</output></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function SoundLayer({ layer }) {
  return (
    <article className="layer-card">
      <div className="layer-head">
        <div><b>{layer.name}</b><span>{layer.role} · {categoryLabels[layer.category] || layer.category}</span></div>
        <strong>{Math.round(layer.gain * 100)}%</strong>
      </div>
      <progress max="1" value={layer.gain} />
      <div className="layer-meta">
        <span>距离 {layer.distance}m</span>
        <span>{movementLabels[layer.movement] || layer.movement}</span>
        <span>混响 {Math.round((layer.reverbMix || 0) * 100)}%</span>
        <span>{layer.lowPassHz}Hz 截止</span>
        {layer.triggerEverySec && <span>约 {layer.triggerEverySec}s/次</span>}
      </div>
      <div className="layer-tags">{(layer.tags || []).map((tag) => <i key={tag}>{tag}</i>)}</div>
    </article>
  );
}

function LibraryCard({ asset, active }) {
  return (
    <article className={`library-item ${active ? 'active' : ''}`}>
      <div className="library-item-head"><b>{asset.name}</b><span>{asset.type === 'loop' ? '循环声床' : '离散触发'}</span></div>
      <p>{categoryLabels[asset.category] || asset.category} · {asset.frequencyProfile} 频段 · {asset.durationSec}s</p>
      <div className="library-tags">{asset.tags.slice(0, 4).map((tag) => <i key={tag}>{tag}</i>)}</div>
      <small>适用：{asset.recommendedStates.map((state) => stateLabels[state] || state).slice(0, 3).join(' / ')}</small>
    </article>
  );
}

export default function App() {
  const [connection, setConnection] = useState('connecting');
  const [bio, setBio] = useState(initialBio);
  const [analysis, setAnalysis] = useState(initialAnalysis);
  const [plan, setPlan] = useState(initialPlan);
  const [soundLibrary, setSoundLibrary] = useState(initialLibrary);
  const [libraryFilter, setLibraryFilter] = useState('all');
  const [mode, setMode] = useState('auto');
  const [speed, setSpeed] = useState(1);
  const [audioStatus, setAudioStatus] = useState('stopped');
  const [muted, setMuted] = useState(false);
  const [logs, setLogs] = useState([]);
  const [history, setHistory] = useState({ hr: [94], respiration: [20], relaxation: [20] });
  const socketRef = useRef(null);
  const previousStateRef = useRef('');
  const engine = useMemo(() => new AdaptiveAudioEngine(setAudioStatus), []);

  useEffect(() => {
    const configured = import.meta.env.VITE_WS_URL;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = configured || `${protocol}//${window.location.hostname}:8787/ws`;
    const socket = new WebSocket(url);
    socketRef.current = socket;
    socket.addEventListener('open', () => setConnection('connected'));
    socket.addEventListener('close', () => setConnection('disconnected'));
    socket.addEventListener('error', () => setConnection('error'));
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.type === 'library') {
        setSoundLibrary(message.payload);
        return;
      }
      if (message.type !== 'frame') return;
      const frame = message.payload;
      setBio(frame.bio);
      setAnalysis(frame.analysis);
      setPlan(frame.soundPlan);
      engine.applyPlan(frame.soundPlan);
      setHistory((prev) => ({
        hr: [...prev.hr, frame.bio.heartRate].slice(-30),
        respiration: [...prev.respiration, frame.bio.respiration].slice(-30),
        relaxation: [...prev.relaxation, frame.analysis.relaxation].slice(-30)
      }));
      if (previousStateRef.current !== frame.analysis.state) {
        previousStateRef.current = frame.analysis.state;
        setLogs((prev) => [{
          time: new Date(frame.timestamp).toLocaleTimeString(),
          title: frame.analysis.stateLabel,
          detail: `${frame.soundPlan.effect} 当前选用：${frame.soundPlan.selectedNames?.join('、') || '等待选声'}`
        }, ...prev].slice(0, 6));
      }
    });
    return () => {
      socket.close();
      engine.stop();
    };
  }, [engine]);

  const activeIds = useMemo(() => new Set((plan.layers || []).map((layer) => layer.id)), [plan.layers]);
  const filteredAssets = useMemo(() => soundLibrary.assets.filter((asset) => libraryFilter === 'all' || asset.category === libraryFilter), [soundLibrary.assets, libraryFilter]);

  const setModeAndSend = (next) => {
    setMode(next);
    send(socketRef.current, 'setMode', next);
  };

  const setPreset = (preset) => {
    send(socketRef.current, 'setPreset', preset);
    if (mode !== 'manual') setModeAndSend('manual');
  };

  const updateManual = (patch) => {
    setBio((prev) => ({ ...prev, ...patch, eeg: { ...prev.eeg, ...(patch.eeg || {}) } }));
    send(socketRef.current, 'setManual', patch);
  };

  const toggleAudio = async () => {
    if (engine.running) engine.stop(); else await engine.start();
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    engine.setMuted(next);
  };

  const audioButtonLabel = audioStatus === 'loading' ? '加载声音中…' : audioStatus === 'playing' ? '停止声音' : '启动声音';

  return (
    <div className="app-shell">
      <header className="hero">
        <div>
          <p className="eyebrow">SOMNALOOP / HACKATHON MVP V2</p>
          <h1>闭环助眠声音设计台</h1>
          <p>从 {soundLibrary.assetCount || plan.libraryAssetCount} 种自然、机械与 ASMR 素材中动态选声，并实时控制远近、轨迹、混响、频率和触发密度。</p>
        </div>
        <div className="hero-actions">
          <span className={`connection ${connection}`}>● {connection === 'connected' ? '实时连接' : connection}</span>
          <button className="primary" onClick={toggleAudio} disabled={audioStatus === 'loading'}>{audioButtonLabel}</button>
          <button className="secondary" onClick={toggleMute} disabled={audioStatus !== 'playing'}>{muted ? '取消静音' : '静音'}</button>
        </div>
      </header>

      <section className="metrics-grid">
        <MetricCard label="心率" value={bio.heartRate} unit=" bpm" helper="模拟" history={history.hr} range={[45, 110]} />
        <MetricCard label="呼吸" value={bio.respiration} unit=" /min" helper="模拟" history={history.respiration} range={[6, 25]} />
        <MetricCard label="血压" value={`${bio.systolic}/${bio.diastolic}`} unit=" mmHg" helper="模拟" />
        <MetricCard label="环境噪声" value={bio.ambientNoise ?? 30} unit=" dB" helper="模拟" />
        <MetricCard label="放松指数" value={analysis.relaxation} unit=" /100" helper="算法估计" history={history.relaxation} range={[0, 100]} />
      </section>

      <main className="dashboard-grid">
        <section className="panel controls-panel">
          <div className="section-heading">
            <div><p className="eyebrow">BIO SIMULATOR</p><h2>生物数据模拟器</h2></div>
            <div className="segmented">
              <button className={mode === 'auto' ? 'active' : ''} onClick={() => setModeAndSend('auto')}>自动演示</button>
              <button className={mode === 'manual' ? 'active' : ''} onClick={() => setModeAndSend('manual')}>手动控制</button>
            </div>
          </div>

          <div className="preset-row">
            {PRESET_BUTTONS.map(([key, label]) => <button key={key} onClick={() => setPreset(key)}>{label}</button>)}
          </div>

          {mode === 'auto' && (
            <Slider label="演示速度" value={speed} min={0.5} max={4} step={0.5} unit="×" onChange={(v) => { setSpeed(v); send(socketRef.current, 'setSpeed', v); }} />
          )}

          <div className={mode === 'manual' ? '' : 'disabled-controls'}>
            <Slider label="心率" value={bio.heartRate} min={45} max={120} unit=" bpm" onChange={(v) => updateManual({ heartRate: v })} />
            <Slider label="呼吸率" value={bio.respiration} min={6} max={28} step={0.5} unit=" /min" onChange={(v) => updateManual({ respiration: v })} />
            <Slider label="收缩压" value={bio.systolic} min={90} max={170} unit=" mmHg" onChange={(v) => updateManual({ systolic: v })} />
            <Slider label="舒张压" value={bio.diastolic} min={50} max={110} unit=" mmHg" onChange={(v) => updateManual({ diastolic: v })} />
            <Slider label="身体活动" value={bio.movement} min={0} max={100} unit="%" onChange={(v) => updateManual({ movement: v })} />
            <Slider label="眼动活动" value={bio.eyeActivity} min={0} max={100} unit="%" onChange={(v) => updateManual({ eyeActivity: v })} />
            <Slider label="压力" value={bio.stress} min={0} max={100} unit="%" onChange={(v) => updateManual({ stress: v })} />
            <Slider label="环境噪声" value={bio.ambientNoise ?? 30} min={18} max={90} unit=" dB" onChange={(v) => updateManual({ ambientNoise: v })} />
          </div>

          <h3>EEG-inspired 模拟频段</h3>
          <div className={mode === 'manual' ? 'eeg-sliders' : 'eeg-sliders disabled-controls'}>
            {Object.entries(bio.eeg).map(([band, value]) => (
              <Slider key={band} label={eegLabels[band]} value={Math.round(value * 100)} min={0} max={100} unit="%" onChange={(v) => updateManual({ eeg: { [band]: v / 100 } })} />
            ))}
          </div>
          <p className="fine-print">这些数据是演示用模拟信号，不构成医学测量、诊断或真实睡眠分期。</p>
        </section>

        <section className="panel state-panel">
          <p className="eyebrow">STATE ESTIMATOR</p>
          <div className="state-badge">{analysis.stateLabel}</div>
          <div className="probability-ring" style={{ '--progress': `${analysis.sleepLikelihood * 3.6}deg` }}>
            <div><strong>{analysis.sleepLikelihood}</strong><span>入睡倾向评分 /100</span></div>
          </div>
          <div className="reason-list">
            {analysis.reasons.map((reason) => <span key={reason}>{reason}</span>)}
          </div>
          <div className="eeg-bars">
            {Object.entries(bio.eeg).map(([band, value]) => (
              <div key={band}><span>{band.toUpperCase()}</span><div><i style={{ width: `${value * 100}%` }} /></div><b>{Math.round(value * 100)}%</b></div>
            ))}
          </div>
          <div className="current-profile">当前模拟场景：<b>{bio.profileLabel}</b></div>
        </section>

        <section className="panel sound-panel">
          <div className="section-heading">
            <div><p className="eyebrow">ADAPTIVE COMPOSER</p><h2>声音编排方案</h2></div>
            <span className="engine-tag">{plan.engine}</span>
          </div>

          <div className="layer-list">
            {(plan.layers || []).length === 0 && <p className="empty">等待后台从素材库生成声音场景……</p>}
            {(plan.layers || []).map((layer) => <SoundLayer key={layer.id} layer={layer} />)}
          </div>

          <div className="plan-grid">
            <div><span>主音量</span><strong>{Math.round(plan.masterVolume * 100)}%</strong></div>
            <div><span>全局高频截止</span><strong>{plan.equalizer?.lowPassHz || 0} Hz</strong></div>
            <div><span>基础距离</span><strong>{plan.spatial?.baseDistance || 0} m</strong></div>
            <div><span>空间宽度</span><strong>{Math.round((plan.spatial?.width || 0) * 100)}%</strong></div>
            <div><span>房间规模</span><strong>{Math.round((plan.spatial?.roomSize || 0) * 100)}%</strong></div>
            <div><span>场景过渡</span><strong>{plan.transitionSec}s</strong></div>
          </div>
          <div className="effect-callout"><b>预期效果</b><p>{plan.effect}</p></div>
          <div className="rationale"><b>决策依据</b><div>{(plan.rationale || []).map((item) => <span key={item}>{item}</span>)}</div></div>
          <p className="fine-print">所有声层均支持独立音量、滤波、距离衰减、HRTF 空间定位、移动轨迹与混响；场景切换使用交叉淡入淡出。</p>
        </section>
      </main>

      <section className="panel library-panel">
        <div className="section-heading">
          <div><p className="eyebrow">SOUND DATABASE</p><h2>声音素材数据库</h2></div>
          <span className="library-count">{soundLibrary.assetCount || plan.libraryAssetCount} 种素材 · 当前激活 {plan.layers?.length || 0} 层</span>
        </div>
        <div className="library-filter">
          {[['all', '全部'], ...Object.entries(categoryLabels)].map(([key, label]) => (
            <button key={key} className={libraryFilter === key ? 'active' : ''} onClick={() => setLibraryFilter(key)}>{label}</button>
          ))}
        </div>
        <div className="library-grid">
          {filteredAssets.map((asset) => <LibraryCard key={asset.id} asset={asset} active={activeIds.has(asset.id)} />)}
        </div>
        <p className="fine-print">当前包内素材为项目自生成的本地演示音频，不依赖网络加载；数据库已预留来源、许可和署名字段，可替换为核验过授权的实录素材。</p>
      </section>

      <section className="panel log-panel">
        <div className="section-heading"><div><p className="eyebrow">DECISION LOG</p><h2>状态变化与干预记录</h2></div></div>
        <div className="log-list">
          {logs.length === 0 && <p className="empty">等待第一条状态变化……</p>}
          {logs.map((log, index) => <article key={`${log.time}-${index}`}><time>{log.time}</time><b>{log.title}</b><p>{log.detail}</p></article>)}
        </div>
      </section>
    </div>
  );
}
