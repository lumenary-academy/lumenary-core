import type { ComponentType } from "react";
import { ExerciseCard } from "../exercises/ExerciseCard";
import type { RenderedExercise } from "../exercises/types";

/**
 * The props of an exercise card: the core's `ExerciseCard`, or a site's card that adds exercise types.
 * `modes` is false where the reasoning-mode label should be left out (see `ExerciseCard`).
 */
export type ExerciseCardComponent = ComponentType<{ exercise: RenderedExercise; index?: number; modes?: boolean }>;

/** A lesson's exercises (the MDX `<Exercises/>`), each in a card; `modes={false}` leaves out the cards' reasoning-mode labels. */
export function ExerciseList({ exercises, Card = ExerciseCard, modes = true }: { exercises: RenderedExercise[]; Card?: ExerciseCardComponent; modes?: boolean }) {
  return (
    <div className="not-prose !mt-6 space-y-5 font-sans">
      {exercises.map((ex, i) => (
        <Card key={ex.id} exercise={ex} index={i} modes={modes} />
      ))}
    </div>
  );
}
