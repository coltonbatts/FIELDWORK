import { GeneratorRegistry } from '@/engine/generators/GeneratorRegistry';
import { TopographyGenerator } from '@/engine/generators/TopographyGenerator';
import type { GeneratorDescriptor } from '@/types';

export const GENERATOR_CATALOG: GeneratorDescriptor[] = [
  {
    id: 'topography',
    code: '001',
    name: 'TOPOGRAPHY',
    status: 'implemented',
    phase: 'PHASE 01',
    description: 'Horizontal elevation lines displaced by live luminance.',
    supportedSignals: ['luminance', 'depth'],
  },
  {
    id: 'point-field',
    code: '002',
    name: 'POINT FIELD',
    status: 'planned',
    phase: 'PHASE 02',
    description: 'Three-dimensional spatial particle portrait.',
    supportedSignals: ['depth', 'luminance'],
  },
  {
    id: 'afterimage',
    code: '003',
    name: 'AFTERIMAGE',
    status: 'planned',
    phase: 'PHASE 03',
    description: 'Long-exposure temporal accumulation and photographic decay.',
    supportedSignals: ['luminance', 'motion'],
  },
  {
    id: 'contour',
    code: '004',
    name: 'CONTOUR',
    status: 'planned',
    phase: 'PHASE 05',
    description: 'Continuous cartographic isolines from signal intensity or depth.',
    supportedSignals: ['luminance', 'depth'],
  },
  {
    id: 'displacement',
    code: '005',
    name: 'DISPLACEMENT',
    status: 'planned',
    phase: 'PHASE 05',
    description: 'Deforming sculptural surface mesh driven by live input.',
    supportedSignals: ['luminance', 'depth'],
  },
];

export function createDefaultGeneratorRegistry(): GeneratorRegistry {
  const registry = new GeneratorRegistry();
  registry.register(() => new TopographyGenerator(), {
    id: 'topography',
    code: '001',
    name: 'TOPOGRAPHY',
    description: 'Horizontal elevation lines displaced by live luminance.',
  });
  return registry;
}
