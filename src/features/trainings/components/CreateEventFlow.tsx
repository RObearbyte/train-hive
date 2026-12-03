import { useState } from 'react';

import type { EventKind, TrainingSession } from '@/lib/database.types';
import { Button, Screen, Hero } from '@/ui';

import { defaultSubtype, kindInfo } from '../domain/events';
import { useSubtypeOptions } from '../hooks/useTrainings';
import { CreateTrainingForm } from './TrainingForm';
import { KindPicker } from './KindPicker';
import { SubtypePicker } from './SubtypePicker';

export interface CreateEventFlowProps {
  communityId: string;
  /** The community's zone: new events are scheduled in it. Must be valid. */
  timezone: string;
  onSaved: (session: TrainingSession) => void;
  /** Leave the flow from its first step. */
  onClose: () => void;
}

type Step = { name: 'kind' } | { name: 'subtype'; kind: EventKind } | { name: 'form'; kind: EventKind; subtype: string };

function SubtypeStep({
  kind,
  initial,
  onBack,
  onContinue,
}: {
  kind: EventKind;
  initial: string;
  onBack: () => void;
  onContinue: (subtype: string) => void;
}) {
  const [subtype, setSubtype] = useState(initial);
  const options = useSubtypeOptions(kind, subtype);
  const info = kindInfo(kind);
  return (
    <Screen
      hero={
        <Hero
          title={`New ${info.label.toLowerCase()}`}
          subtitle={`Which type of ${info.label.toLowerCase()} is it?`}
          onBack={onBack}
        />
      }
      scroll
    >
      <SubtypePicker label="Type" options={options} value={subtype} onChange={setSubtype} />
      <Button label="Continue" size="lg" fullWidth onPress={() => onContinue(subtype)} />
    </Screen>
  );
}

/**
 * Create flow: pick a kind (four cards), pick a subtype, then the details form for that kind.
 * Back goes one step up; from the first step it leaves the flow.
 */
export function CreateEventFlow({ communityId, timezone, onSaved, onClose }: CreateEventFlowProps) {
  const [step, setStep] = useState<Step>({ name: 'kind' });

  if (step.name === 'form') {
    return (
      <CreateTrainingForm
        communityId={communityId}
        timezone={timezone}
        kind={step.kind}
        subtype={step.subtype}
        onSaved={onSaved}
        onClose={onClose}
      />
    );
  }

  if (step.name === 'subtype') {
    return (
      <SubtypeStep
        kind={step.kind}
        initial={defaultSubtype(step.kind)}
        onBack={() => setStep({ name: 'kind' })}
        onContinue={(subtype) => setStep({ name: 'form', kind: step.kind, subtype })}
      />
    );
  }

  return (
    <Screen hero={<Hero title="New event" subtitle="What kind of event do you want to create?" onBack={onClose} />} scroll>
      <KindPicker onPick={(kind) => setStep({ name: 'subtype', kind })} />
    </Screen>
  );
}
