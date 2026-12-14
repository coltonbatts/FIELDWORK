import { describe, expect, it, vi } from 'vitest';
import { GeneratorRegistry } from '@/engine/generators/GeneratorRegistry';
import { createDefaultGeneratorRegistry } from '@/engine/generators/registry';
import type {
  AnalysisSignalType,
  GeneratorInitContext,
  GeneratorRenderFrame,
  ParameterSpec,
  VisualGenerator,
} from '@/types';

interface FixtureParams {
  density: number;
  inverted: boolean;
}

class FixtureGenerator implements VisualGenerator<FixtureParams> {
  readonly id = 'fixture-grid';
  readonly code = '999';
  readonly name = 'FIXTURE GRID';
  readonly description = 'Minimal test fixture proving generator extensibility.';
  readonly supportedSignals: readonly AnalysisSignalType[] = ['luminance'];
  readonly defaults: Readonly<FixtureParams> = { density: 32, inverted: false };
  readonly parameterSpecs: readonly ParameterSpec<Extract<keyof FixtureParams, string>>[] = [
    { kind: 'number', key: 'density', label: 'DENSITY', min: 4, max: 128, step: 1, decimals: 0 },
    { kind: 'boolean', key: 'inverted', label: 'INVERTED' },
  ];

  private params: FixtureParams = { ...this.defaults };
  readonly onDispose = vi.fn();
  readonly onRender = vi.fn();

  init(_context: GeneratorInitContext): void {}

  setParams(params: FixtureParams): void {
    this.params = this.deserializeParams(params as unknown as Record<string, unknown>);
  }

  getParams(): FixtureParams {
    return { ...this.params };
  }

  render(frame: GeneratorRenderFrame): void {
    this.onRender(frame);
  }

  resize(): void {}

  reset(): void {
    this.params = { ...this.defaults };
  }

  serializeParams(): Record<string, unknown> {
    return { ...this.params };
  }

  deserializeParams(raw: Record<string, unknown>): FixtureParams {
    const rawDensity = typeof raw.density === 'number' ? raw.density : this.defaults.density;
    return {
      density: Math.min(128, Math.max(4, Math.round(rawDensity))),
      inverted: typeof raw.inverted === 'boolean' ? raw.inverted : this.defaults.inverted,
    };
  }

  dispose(): void {
    this.onDispose();
  }
}

describe('Modular GeneratorRegistry extensibility', () => {
  it('registers 001 TOPOGRAPHY by default without fake generators', () => {
    const registry = createDefaultGeneratorRegistry();
    expect(registry.list().map((g) => g.id)).toEqual(['topography']);
    expect(registry.has('topography')).toBe(true);
    expect(registry.has('point-field')).toBe(false);
  });

  it('supports registering, instantiating, configuring, resetting, and disposing a new generator', () => {
    const registry = new GeneratorRegistry();
    registry.register(() => new FixtureGenerator());

    expect(registry.has('fixture-grid')).toBe(true);
    const instance = registry.create('fixture-grid') as unknown as FixtureGenerator;

    instance.setParams({ density: 500, inverted: true });
    expect(instance.getParams()).toEqual({ density: 128, inverted: true });

    instance.reset();
    expect(instance.getParams()).toEqual({ density: 32, inverted: false });

    instance.dispose();
    expect(instance.onDispose).toHaveBeenCalledTimes(1);
  });

  it('throws cleanly when requesting an unregistered generator ID', () => {
    const registry = new GeneratorRegistry();
    expect(() => registry.create('nonexistent')).toThrow(/not registered/i);
  });
});
