import type { GeneratorId, VisualGenerator } from '@/types';

export type GeneratorFactory<TParams extends object = Record<string, unknown>> =
  () => VisualGenerator<TParams>;

export interface RegisteredGeneratorEntry {
  id: string;
  code: string;
  name: string;
  description: string;
  create: GeneratorFactory<Record<string, unknown>>;
}

/**
 * Registry decoupling FieldworkEngine from concrete VisualGenerator implementations.
 * Future generators register here without changing the core rendering loop.
 */
export class GeneratorRegistry {
  private entries = new Map<string, RegisteredGeneratorEntry>();

  register<TParams extends object>(
    factory: GeneratorFactory<TParams>,
    meta?: { id: string; code: string; name: string; description: string },
  ): void {
    let entryMeta = meta;
    if (!entryMeta) {
      const probe = factory();
      entryMeta = {
        id: probe.id,
        code: probe.code,
        name: probe.name,
        description: probe.description,
      };
      probe.dispose();
    }

    this.entries.set(entryMeta.id, {
      ...entryMeta,
      create: factory as unknown as GeneratorFactory<Record<string, unknown>>,
    });
  }

  has(id: string): boolean {
    return this.entries.has(id);
  }

  get(id: string): RegisteredGeneratorEntry | undefined {
    return this.entries.get(id);
  }

  create(id: string): VisualGenerator<Record<string, unknown>> {
    const entry = this.entries.get(id);
    if (!entry) {
      throw new Error(`Generator "${id}" is not registered.`);
    }
    return entry.create();
  }

  list(): RegisteredGeneratorEntry[] {
    return Array.from(this.entries.values());
  }
}

export function isKnownGeneratorId(id: string): id is GeneratorId {
  return (
    id === 'topography' ||
    id === 'point-field' ||
    id === 'afterimage' ||
    id === 'contour' ||
    id === 'displacement'
  );
}
