import { useCallback, useState } from "react";

/**
 * Represents the type for either a Set or an array of values.
 * @template T - The type of values in the set.
 */
type SetOrValues<T> = Set<T> | T[];

/**
 * Represents the actions available to interact with the set state.
 * @template T - The type of values in the set.
 */
interface UseSetActions<T> {
  /** Add a value to the set. */
  add: (value: T) => void;
  /** Add all values to the set. */
  addAll: (values: SetOrValues<T>) => void;
  /** Remove a value from the set. */
  remove: (value: T) => void;
  /** Toggle a value in the set (add if not present, remove if present). */
  toggle: (value: T) => void;
  /** Reset the set to an empty state. */
  reset: Set<T>["clear"];
}

/**
 * Represents the return type of the `useSet` hook.
 * We hide some setters from the returned set to disable autocompletion.
 * @template T - The type of values in the set.
 */
type UseSetReturn<T> = [
  Omit<Set<T>, "add" | "clear" | "delete">,
  UseSetActions<T>,
];

/**
 * Custom hook that manages a [`Set`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set) state with setter actions.
 *
 * Based on the [useMap hook](https://github.com/juliencrn/usehooks-ts/blob/master/packages/usehooks-ts/src/useMap/useMap.ts) from usehooks-ts.
 *
 * @template T - The type of values in the set.
 * @param {SetOrValues<T>} [initialState] - The initial state of the set as a Set or an array of values (optional).
 * @returns {UseSetReturn<T>} A tuple containing the set state and actions to interact with the set.
 * @public
 * @example
 * ```tsx
 * const [set, setActions] = useSet<string>();
 * // Access the `set` state and use `setActions` to add, remove, toggle, or reset values.
 * ```
 */
export function useSet<T>(
  initialState: SetOrValues<T> = new Set(),
): UseSetReturn<T> {
  const [set, setSet] = useState(new Set(initialState));

  const actions: UseSetActions<T> = {
    add: useCallback((value) => {
      setSet((prev) => {
        const copy = new Set(prev);
        copy.add(value);
        return copy;
      });
    }, []),

    addAll: useCallback((values) => {
      setSet(() => new Set(values));
    }, []),

    remove: useCallback((value) => {
      setSet((prev) => {
        const copy = new Set(prev);
        copy.delete(value);
        return copy;
      });
    }, []),

    toggle: useCallback((value) => {
      setSet((prev) => {
        const copy = new Set(prev);
        if (copy.has(value)) {
          copy.delete(value);
        } else {
          copy.add(value);
        }
        return copy;
      });
    }, []),

    reset: useCallback(() => {
      setSet(() => new Set());
    }, []),
  };

  return [set, actions];
}
