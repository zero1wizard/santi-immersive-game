import type { CharacterDefinition, CharacterState } from '../../engine/types';

interface CharacterCardProps {
  character: CharacterDefinition;
  state: CharacterState;
}

export function CharacterCard({ character, state }: CharacterCardProps) {
  return (
    <article className="panel character-card">
      <div className="panel-header compact">
        <div>
          <h3>{character.name}</h3>
          <div className="eyebrow">
            {character.role} / {character.faction}
          </div>
        </div>
        <div className="character-metrics">
          <span>影响 {state.influence}</span>
          <span>信任 {state.trust}</span>
        </div>
      </div>
      <p>{character.publicStance}</p>
      <div className="muted-line">专长: {character.specialty}</div>
      <div className={`secret-box ${state.revealed ? 'revealed' : ''}`}>
        {state.revealed ? `隐藏倾向: ${character.hiddenTendency}` : '隐藏倾向: 威胁值提升后揭示'}
      </div>
    </article>
  );
}
