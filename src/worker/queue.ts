export interface Entry { id: string; country: string; since?: number }

/** Waiting players, grouped by country so finding a rival does not scan everyone. */
export class Queue<T> {
  private countries = new Map<string, Map<T, Entry>>();
  size = 0;

  add(item: T, entry: Entry) {
    let group = this.countries.get(entry.country);
    if (!group) this.countries.set(entry.country, (group = new Map()));
    if (!group.has(item)) this.size++;
    group.set(item, entry);
  }

  remove(item: T, entry: Entry) {
    const group = this.countries.get(entry.country);
    if (!group?.delete(item)) return;
    this.size--;
    if (!group.size) this.countries.delete(entry.country);
  }

  /** Removes and returns a waiting player from another country. */
  takeRival(me: Entry): T | undefined {
    for (const [country, group] of this.countries) {
      if (country === me.country) continue;
      for (const [item, other] of group) {
        if (other.id === me.id) continue;
        this.remove(item, other);
        return item;
      }
    }
  }

  /** Removes and returns up to `max` waiting players that `old` accepts. */
  takeWhere(old: (entry: Entry) => boolean, max: number): T[] {
    const taken: T[] = [];
    for (const group of this.countries.values()) {
      for (const [item, entry] of group) {
        if (taken.length >= max) return taken;
        if (!old(entry)) continue;
        this.remove(item, entry);
        taken.push(item);
      }
    }
    return taken;
  }

  /** Removes and returns up to `max` pairs from anyone still waiting. */
  takePairs(max: number): [T, T][] {
    const pairs: [T, T][] = [];
    let held: [T, Entry] | undefined;
    for (const group of this.countries.values()) {
      for (const [item, entry] of group) {
        if (pairs.length >= max) break;
        if (!held) held = [item, entry];
        else if (held[1].id !== entry.id) {
          pairs.push([held[0], item]);
          this.remove(held[0], held[1]);
          this.remove(item, entry);
          held = undefined;
        }
      }
    }
    return pairs;
  }
}
