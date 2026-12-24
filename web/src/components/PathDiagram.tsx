// "Why this clash" diagram: medicines and ingredients joined by plain-word links.
// Lays out in a row when there is room and stacks vertically when there is not, so it never scrolls sideways.
import { ArrowRight, Play, Stop } from '@phosphor-icons/react';
import { Fragment, useMemo } from 'react';
import { useStepPlayback } from '../hooks/useStepPlayback';
import type { Lang } from '../i18n';
import { CLASH_CARD_STRINGS, type ClashCardStrings } from '../i18n/clashCard';
import { buildPathModel, linkEnds, type PathLink, type PathModel } from '../pathModel';
import type { PathNodeStep, PathStep, Severity } from '../types';
import '../look/why.css';

interface PathDiagramProps {
  path: PathStep[];
  severity: Severity;
  lang?: Lang;
}

function verbFor(s: ClashCardStrings, rel: string): string {
  return s.verbs[rel] ?? rel.toLowerCase().replace(/_/g, ' ');
}

function linkSentence(s: ClashCardStrings, model: PathModel, i: number): string {
  const { from, to } = linkEnds(model, i);
  return s.linkSentence(from, verbFor(s, model.links[i]?.rel ?? ''), to);
}

function DiagramNode({ node, kind, lit }: { node: PathNodeStep; kind: string; lit: boolean }) {
  return (
    <div className={`pd-node pd-${node.label.toLowerCase()} ${lit ? 'is-lit' : ''}`}>
      <span className="pd-kind">{kind}</span>
      <span className="pd-name">{node.name}</span>
    </div>
  );
}

function DiagramLink({ link, verb, lit }: { link: PathLink; verb: string; lit: boolean }) {
  const classes = ['pd-link', link.incoming && 'is-incoming', link.isClash && 'is-clash', lit && 'is-lit'];
  return (
    <div className={classes.filter(Boolean).join(' ')}>
      <span className="pd-verb">{verb}</span>
      <code className="pd-rel hood-only">{link.rel}</code>
      <span className="pd-arrow">
        <ArrowRight size={16} weight="duotone" aria-hidden="true" />
      </span>
    </div>
  );
}

export function PathDiagram({ path, severity, lang = 'en' }: PathDiagramProps) {
  const s = CLASH_CARD_STRINGS[lang];
  const model = useMemo(() => buildPathModel(path), [path]);
  const total = model.links.length;
  const { active, toggle } = useStepPlayback(total);
  const playing = active >= 0;
  const isLitNode = (i: number) => playing && (i === active || i === active + 1);
  const description = model.links.map((_, i) => linkSentence(s, model, i)).join('. ');

  return (
    <div className={`path-diagram pd-tone-${severity}`}>
      <div className={`pd-flow ${playing ? 'is-playing' : ''}`} role="img" aria-label={description}>
        {model.nodes.map((node, i) => {
          const link = model.links[i];
          return (
            <Fragment key={`${node.label}-${node.name}-${i}`}>
              <DiagramNode node={node} kind={s.nodeKinds[node.label] ?? node.label} lit={isLitNode(i)} />
              {link && <DiagramLink link={link} verb={verbFor(s, link.rel)} lit={i === active} />}
            </Fragment>
          );
        })}
      </div>
      {total > 0 && (
        <div className="pd-toolbar">
          <button
            type="button"
            className="pd-play"
            data-testid="play-path-btn"
            aria-pressed={playing}
            onClick={toggle}
          >
            {playing ? (
              <Stop size={15} weight="duotone" aria-hidden="true" />
            ) : (
              <Play size={15} weight="duotone" aria-hidden="true" />
            )}
            {playing ? s.stopSteps : s.playSteps}
          </button>
          {playing && (
            <span className="pd-caption" role="status" data-testid="path-hop-caption">
              {s.stepCaption(active + 1, total, linkSentence(s, model, active))}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
