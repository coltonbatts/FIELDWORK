import type { GeneratorDescriptor } from '@/types';

export const GENERATOR_CATALOG: GeneratorDescriptor[] = [
  {
    id: 'topography',
    code: '001',
    name: 'TOPOGRAPHY',
    status: 'implemented',
    phase: 'PHASE 01',
    description: 'Horizontal elevation lines displaced by live luminance.',
  },
  {
    id: 'point-field',
    code: '002',
    name: 'POINT FIELD',
    status: 'planned',
    phase: 'PHASE 02',
    description: 'Three-dimensional spatial particle portrait.',
  },
  {
    id: 'afterimage',
    code: '003',
    name: 'AFTERIMAGE',
    status: 'planned',
    phase: 'PHASE 03',
    description: 'Long-exposure temporal accumulation and photographic decay.',
  },
  {
    id: 'contour',
    code: '004',
    name: 'CONTOUR',
    status: 'planned',
    phase: 'PHASE 05',
    description: 'Continuous cartographic isolines from signal intensity or depth.',
  },
  {
    id: 'displacement',
    code: '005',
    name: 'DISPLACEMENT',
    status: 'planned',
    phase: 'PHASE 05',
    description: 'Deforming sculptural surface mesh driven by live input.',
  },
];
