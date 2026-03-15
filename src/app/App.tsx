import { useEffect, useMemo, useState } from 'react';
import { characters } from '../data/characters';
import { operations } from '../data/operations';
import { researchNodes } from '../data/research';
import { deriveDecisionMap, type ConsequenceFilter } from '../engine/decisionMap';
import { clearState, loadState, saveState } from './storage';
import { useAudioFeedback } from './useAudioFeedback';
import { useGameHotkeys } from './useGameHotkeys';
import { createInitialState } from '../engine/initialState';
import {
  canUseOperation,
  executeTurn,
  getActiveEvent,
  getAdvisorRecommendation,
  getBriefingSummary,
  getEndingProgress,
  getResearchStatus,
  setActiveResearch,
  setSelectedChoice,
  setSelectedOperation,
  setView,
  summarizeState,
} from '../engine/reducer';
import type { GameState, ViewKey } from '../engine/types';
import { BriefingPanel } from '../ui/components/BriefingPanel';
import { CharacterCard } from '../ui/components/CharacterCard';
import { DecisionMapPanel } from '../ui/components/DecisionMapPanel';
import { EventPanel } from '../ui/components/EventPanel';
import { OperationCard } from '../ui/components/OperationCard';
import { ResearchCard } from '../ui/components/ResearchCard';
import { StatCard } from '../ui/components/StatCard';
import { TimelineList } from '../ui/components/TimelineList';
import './styles.css';

const tabs: Array<{ id: ViewKey; label: string }> = [
  { id: 'dashboard', label: '1 指挥总览' },
  { id: 'council', label: '2 理事会' },
  { id: 'research', label: '3 研究' },
  { id: 'operations', label: '4 行动' },
  { id: 'timeline', label: '5 时间线' },
  { id: 'decisionMap', label: '6 决策图谱' },
  { id: 'summary', label: '7 终局' },
];

function App() {
  const [state, setState] = useState<GameState>(() => loadState());
  const [seedInput, setSeedInput] = useState(String(loadState().seed));
  const [decisionFilter, setDecisionFilter] = useState<ConsequenceFilter>('all');
  const activeEvent = useMemo(() => getActiveEvent(state), [state]);
  const researchStatus = useMemo(() => getResearchStatus(state), [state]);
  const summary = useMemo(() => summarizeState(state), [state]);
  const briefing = useMemo(() => getBriefingSummary(state), [state]);
  const endingProgress = useMemo(() => getEndingProgress(state), [state]);
  const advisor = useMemo(() => getAdvisorRecommendation(state), [state]);
  const decisionMapEntries = useMemo(
    () => deriveDecisionMap(state.decisionHistory, decisionFilter, 12),
    [decisionFilter, state.decisionHistory],
  );
  const audio = useAudioFeedback();

  useEffect(() => {
    saveState(state);
  }, [state]);

  const handleSave = () => {
    audio.playUiClick();
    saveState(state);
  };
  const handleLoad = () => {
    audio.playUiClick();
    setState(loadState());
  };
  const handleEndTurn = () => {
    audio.playTurnResolve();
    setState((current) => executeTurn(current).state);
  };

  useGameHotkeys({
    onViewChange: (view) => setState((current) => setView(current, view)),
    onEndTurn: handleEndTurn,
    onSave: handleSave,
    onLoad: handleLoad,
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        return;
      }
      const operation = operations.find((item) => item.shortcut.toLowerCase() === event.key.toLowerCase());
      if (!operation) {
        return;
      }
      setState((current) =>
        canUseOperation(current, operation.id)
          ? setSelectedOperation(current, current.selectedOperationId === operation.id ? null : operation.id)
          : current,
      );
    };

    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  return (
    <>
      <a href="#main-content" className="skip-link">
        跳到主内容
      </a>
      <main className="shell">
        <aside className="sidebar" aria-label="主导航与控制">
          <div className="brand-block">
            <div className="eyebrow">Dark Forest: Crisis Command</div>
            <h1>黑暗森林危机指挥</h1>
            <p>观察 → 分析 → 决策 → 执行 → 后果</p>
          </div>
          <nav className="tab-list" aria-label="主视图">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                className={state.activeView === tab.id ? 'active' : ''}
                aria-current={state.activeView === tab.id ? 'page' : undefined}
                onClick={() => {
                  audio.playUiClick();
                  setState((current) => setView(current, tab.id));
                }}
              >
                {tab.label}
              </button>
            ))}
          </nav>
          <section className="panel sidebar-panel">
            <div className="eyebrow">运行控制</div>
            <div className="seed-controls">
              <input
                aria-label="种子"
                value={seedInput}
                onChange={(event) => setSeedInput(event.target.value)}
              />
              <button onClick={() => {
                audio.playUiClick();
                setState(createInitialState(seedInput || 'DFCC-MVP'));
              }}>新局</button>
            </div>
            <div className="button-row">
              <button onClick={handleSave}>
                保存 <kbd>S</kbd>
              </button>
              <button onClick={handleLoad}>
                载入 <kbd>L</kbd>
              </button>
              <button
                onClick={() => {
                  audio.playUiClick();
                  clearState();
                  setState(createInitialState('DFCC-MVP'));
                }}
              >
                重置
              </button>
            </div>
            <div className="audio-toggle-row">
              <button onClick={audio.toggleMuted}>
                {audio.muted ? '取消静音' : '静音音效'}
              </button>
              <span className="muted-line">
                {audio.prefersReducedMotion ? '检测到减少动态偏好，音效默认停用。' : 'UI 点击与回合结算使用占位音效。'}
              </span>
            </div>
          </section>
          <section className="panel sidebar-panel">
            <div className="eyebrow">状态摘要</div>
            <div className="summary-stack">
              <span>{summary.month}</span>
              <strong>{summary.eventTitle}</strong>
              <span>{summary.deterrenceBand}</span>
              <span>威胁指数 {state.threat}</span>
            </div>
          </section>
          <section className="panel sidebar-panel hotkey-panel">
            <div className="eyebrow">快捷键</div>
            <ul className="dense-list hotkey-list">
              <li>
                <span>视图切换</span>
                <span><kbd>1</kbd>-<kbd>7</kbd></span>
              </li>
              <li>
                <span>结束回合</span>
                <span><kbd>Enter</kbd></span>
              </li>
              <li>
                <span>保存 / 载入</span>
                <span><kbd>S</kbd> / <kbd>L</kbd></span>
              </li>
              <li>
                <span>行动面板</span>
                <span><kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> <kbd>R</kbd> <kbd>T</kbd> <kbd>Y</kbd></span>
              </li>
            </ul>
          </section>
        </aside>

        <section className="content" id="main-content">
          <header className="topbar" aria-live="polite">
            <div>
              <div className="eyebrow">月度总览</div>
              <h2>
                第 {state.turn}/{state.maxTurns} 回合 · {summary.month}
              </h2>
              <p className="muted-line">{briefing.threatLabel} · {briefing.publicMood}</p>
            </div>
            <div className="button-row">
              <button onClick={handleEndTurn} className="primary-button">
                结束回合 <kbd>Enter</kbd>
              </button>
            </div>
          </header>

        <section className="stats-grid">
          <StatCard label="能源" value={state.resources.energy} resourceKey="energy" />
          <StatCard label="算力" value={state.resources.compute} resourceKey="compute" />
          <StatCard label="公众信任" value={state.resources.publicTrust} resourceKey="publicTrust" />
          <StatCard label="工业产能" value={state.resources.industrialCapacity} resourceKey="industrialCapacity" />
          <StatCard label="威慑值" value={state.resources.deterrence} resourceKey="deterrence" />
          <StatCard label="暴露风险" value={state.resources.exposureRisk} resourceKey="exposureRisk" />
        </section>

        {state.activeView === 'dashboard' && (
          <section className="view-grid">
            <section className="stack">
              <BriefingPanel briefing={briefing} />
              <EventPanel
                event={activeEvent}
                selectedChoiceId={state.selectedChoiceId}
                advisor={advisor}
                onSelectChoice={(choiceId) => {
                  audio.playUiClick();
                  setState((current) => setSelectedChoice(current, choiceId));
                }}
                onEndTurn={handleEndTurn}
              />
            </section>
            <section className="stack">
              <section className="panel analysis-panel">
                <div className="eyebrow">分析面板</div>
                <h2>本月研判</h2>
                <ul className="dense-list">
                  <li>威胁指数越高，理论研究越可能被锁死并转向工程替代。</li>
                  <li>高威慑能改善终局评价，但会推高暴露与国际摩擦。</li>
                  <li>公共信任跌穿底线会直接导致失控终局。</li>
                </ul>
              </section>
              <section className="panel loop-panel">
                <div className="eyebrow">当前回合循环</div>
                <ol className="dense-list numbered">
                  <li>观察当前事件与指标波动。</li>
                  <li>分析情报与研究封锁态势。</li>
                  <li>选择事件选项与配套行动。</li>
                  <li>执行回合并结算延迟后果。</li>
                  <li>在时间线中追踪长期影响。</li>
                </ol>
              </section>
              <section className="panel">
                <div className="eyebrow">指挥提示</div>
                <h2>本月优先级</h2>
                <p>{briefing.recommendation}</p>
                <p>{briefing.operationReadiness}</p>
                <p>{briefing.researchFocus}</p>
              </section>
            </section>
          </section>
        )}

        {state.activeView === 'council' && (
          <section className="cards-grid">
            {characters.map((character) => (
              <CharacterCard key={character.id} character={character} state={state.characters[character.id]} />
            ))}
          </section>
        )}

        {state.activeView === 'research' && (
          <section className="view-grid">
            <section className="cards-grid compact-grid">
              {researchNodes.map((node) => (
                <ResearchCard
                  key={node.id}
                  node={node}
                  isActive={state.research.activeId === node.id}
                  isCompleted={state.research.completed.includes(node.id)}
                  redirected={researchStatus.redirected.includes(node.id)}
                  blocked={state.research.blocked.includes(node.id)}
                  onSelect={(id) => {
                    audio.playUiClick();
                    setState((current) => setActiveResearch(current, id));
                  }}
                />
              ))}
            </section>
            <section className="stack">
              <section className="panel">
                <div className="eyebrow">研究队列</div>
                <h2>{state.research.activeId ? researchNodes.find((node) => node.id === state.research.activeId)?.name : '未指定'}</h2>
                <p>当前进度 {state.research.progress}</p>
                <p>可选项目 {researchStatus.available.length}</p>
                <p>转向项目 {researchStatus.redirected.length}</p>
              </section>
              <section className="panel">
                <div className="eyebrow">封锁说明</div>
                <p>当威胁指数过高时，高阶理论节点会被封锁，并自动暴露对应的工程替代路线。</p>
              </section>
            </section>
          </section>
        )}

        {state.activeView === 'operations' && (
          <section className="cards-grid compact-grid">
            {operations.map((operation) => (
              <OperationCard
                key={operation.id}
                operation={operation}
                selected={state.selectedOperationId === operation.id}
                unavailable={!canUseOperation(state, operation.id)}
                cooldown={state.operationCooldowns[operation.id] ?? 0}
                onSelect={(id) => {
                  audio.playUiClick();
                  setState((current) => setSelectedOperation(current, id));
                }}
              />
            ))}
          </section>
        )}

        {state.activeView === 'timeline' && <TimelineList entries={state.timeline} />}

        {state.activeView === 'decisionMap' && (
          <DecisionMapPanel
            entries={decisionMapEntries}
            filter={decisionFilter}
            onFilterChange={(filter) => {
              audio.playUiClick();
              setDecisionFilter(filter);
            }}
          />
        )}

        {state.activeView === 'summary' && (
          <section className="view-grid">
            <section className="panel ending-panel">
              <div className="eyebrow">终局</div>
              <h2>{state.status === 'running' ? '尚未结束' : state.status === 'won' ? '战略完成' : '系统失稳'}</h2>
              <p>{state.endingSummary || '游戏进行中。终局会根据威慑、信任、暴露与文明保全状况判定。'}</p>
              <div className="ending-status-grid" aria-label="终局解锁状态">
                {endingProgress.map((ending) => (
                  <article
                    key={ending.id}
                    className={`ending-condition ${ending.achieved ? 'achieved' : ending.unlocked ? 'unlocked' : ''}`}
                  >
                    <div className="panel-header compact">
                      <div>
                        <h3>{ending.title}</h3>
                        <p className="muted-line">{ending.status === 'won' ? '胜利变体' : '失败变体'}</p>
                      </div>
                      <span className="ending-badge">
                        {ending.achieved ? '已达成' : ending.unlocked ? '条件满足' : '未满足'}
                      </span>
                    </div>
                    <p>{ending.summary}</p>
                    <p className="muted-line">条件: {ending.conditionText}</p>
                  </article>
                ))}
              </div>
              <div className="button-row">
                <button onClick={() => {
                  audio.playUiClick();
                  setState((current) => setView(current, 'timeline'));
                }}>查看时间线</button>
                <button onClick={() => {
                  audio.playUiClick();
                  setState((current) => setView(current, 'decisionMap'));
                }}>查看决策图谱</button>
                <button onClick={() => {
                  audio.playUiClick();
                  setState(createInitialState(seedInput || 'DFCC-MVP'));
                }}>重新开始</button>
              </div>
            </section>
            <TimelineList entries={state.timeline.slice(0, 12)} />
          </section>
        )}
        </section>
      </main>
    </>
  );
}

export default App;
