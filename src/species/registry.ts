import type { SeedSpecies } from '../types/index.js';
import { BUILTIN_SPECIES } from './presets.js';

/**
 * Registry pattern for managing built-in, custom, and mutated SeedSpecies.
 */
export interface SpeciesRegistry {
  register(species: SeedSpecies): void;
  get(id: string): SeedSpecies | undefined;
  has(id: string): boolean;
  getAll(): SeedSpecies[];
  remove(id: string): boolean;
}

export function createSpeciesRegistry(
  initialSpecies: SeedSpecies[] = Object.values(BUILTIN_SPECIES),
): SpeciesRegistry {
  const store = new Map<string, SeedSpecies>();
  for (const species of initialSpecies) {
    store.set(species.id, species);
  }

  return {
    register(species: SeedSpecies): void {
      store.set(species.id, species);
    },
    get(id: string): SeedSpecies | undefined {
      return store.get(id);
    },
    has(id: string): boolean {
      return store.has(id);
    },
    getAll(): SeedSpecies[] {
      return Array.from(store.values());
    },
    remove(id: string): boolean {
      return store.delete(id);
    },
  };
}

export const defaultSpeciesRegistry = createSpeciesRegistry();
