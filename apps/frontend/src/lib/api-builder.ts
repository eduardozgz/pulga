import type {
  QueryKey,
  UseMutationOptions,
  UseQueryOptions,
} from "@tanstack/react-query";

import { queryClient } from "./react-query";

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-return */
type AnyFunction = (...args: any[]) => any;

interface QueryBuilder<TFn extends AnyFunction> {
  queryKey: (...args: Parameters<TFn>) => QueryKey;
  queryFn: TFn;
  queryOptions: (
    ...args: Parameters<TFn>
  ) => UseQueryOptions<Awaited<ReturnType<TFn>>>;
}

type MutationData<TFn extends AnyFunction> =
  Parameters<TFn> extends [...infer _Rest, infer _Last] ? _Last : void;

type MutationParams<TFn extends AnyFunction> =
  Parameters<TFn> extends [...infer _Rest, infer _Last] ? _Rest : [];

interface MutationConfig<TData, TVariables> {
  // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
  onMutate?: (variables: TVariables) => Promise<unknown> | unknown;
  onError?: (
    error: Error,
    variables: TVariables,
    context: unknown,
  ) => Promise<void> | void;
  onSuccess?: (
    data: TData,
    variables: TVariables,
    context: unknown,
  ) => Promise<void> | void;
  onSettled?: (
    data: TData | undefined,
    error: Error | null,
    variables: TVariables,
    context: unknown,
  ) => Promise<void> | void;
  invalidate?: boolean;
}

interface MutationBuilder<TFn extends AnyFunction> {
  mutationOptions: (
    ...params: MutationParams<TFn>
  ) => (
    config?: MutationConfig<Awaited<ReturnType<TFn>>, MutationData<TFn>>,
  ) => UseMutationOptions<Awaited<ReturnType<TFn>>, Error, MutationData<TFn>>;
}

export function createQueryBuilder<TFn extends AnyFunction>(
  keyPrefix: QueryKey,
  fn: TFn,
): QueryBuilder<TFn> {
  return {
    queryKey: (...args: Parameters<TFn>) => [...keyPrefix, ...args],
    queryFn: fn,
    queryOptions: (...args: Parameters<TFn>) => ({
      queryKey: [...keyPrefix, ...args],
      queryFn: () => fn(...args) as Awaited<ReturnType<TFn>>,
    }),
  };
}

export function createMutationBuilder<TFn extends AnyFunction>(
  keyPrefix: QueryKey,
  fn: TFn,
): MutationBuilder<TFn> {
  type Params = MutationParams<TFn>;
  type Data = MutationData<TFn>;

  return {
    mutationOptions:
      (...params: Params) =>
      (config?: MutationConfig<Awaited<ReturnType<TFn>>, Data>) => ({
        mutationFn: (data: Data) =>
          fn(...([...params, data] as Parameters<TFn>)) as Awaited<
            ReturnType<TFn>
          >,
        onMutate: config?.onMutate,
        onError: config?.onError,
        onSuccess: async (data, variables, context) => {
          if (config?.onSuccess) {
            await config.onSuccess(data, variables, context);
          }
          if (config?.invalidate !== false) {
            await queryClient.invalidateQueries({ queryKey: keyPrefix });
          }
        },
        onSettled: config?.onSettled,
      }),
  };
}
