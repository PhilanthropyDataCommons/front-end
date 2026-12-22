import { ref, onMounted, watch } from 'vue';
import { useKeycloak } from '@dsb-norge/vue-keycloak-js';
import { getLogger } from './logger';
import type { Ref } from 'vue';

const logger = getLogger('pdc-api');

/*  eslint-disable-next-line @typescript-eslint/prefer-destructuring --
 * Importing the full path of the enviornment variable seems to be
 * necessary to properly instantiate it. This occurs in applications
 * that import this file, such as the admin interface.
 */
const API_URL = import.meta.env.VITE_API_URL;

export function throwIfNotOk(res: Response): Response {
	if (!res.ok) {
		throw new Error(`Response status: ${res.status} ${res.statusText}`);
	}
	return res;
}

export interface PdcApiOptions {
	ignoreSupersededResponses?: boolean;
}

export function usePdcApi<T>(
	path: string,
	params = new URLSearchParams(),
	{ ignoreSupersededResponses = false }: PdcApiOptions = {},
): {
	data: Ref<T | null>;
	fetchData: () => Promise<void>;
	isLoading: Ref<boolean>;
	error: Ref<unknown>;
} {
	const data: Ref<T | null> = ref(null);

	const isLoading = ref(true);
	const error: Ref<unknown> = ref(null);

	let latestRequest: symbol | null = null;
	const isCurrent = (request: symbol): boolean =>
		!ignoreSupersededResponses || request === latestRequest;

	const fetchData = async (): Promise<void> => {
		const request = Symbol('request');
		latestRequest = request;
		data.value = null;
		error.value = null;
		isLoading.value = true;
		try {
			const { token } = useKeycloak();
			const url = new URL(path, API_URL);
			url.search = params.toString();
			const res = await fetch(url.toString(), {
				headers: { Authorization: `Bearer ${token}` },
			}).then(throwIfNotOk);
			/*  eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion --
			 * We are assuming here that the pdc-service being communicated with is functioning
			 * correctly, such that if the request is successful, the response is valid JSON of the
			 */
			const body = (await res.json()) as T;
			if (isCurrent(request)) {
				data.value = body;
			}
		} catch (err) {
			if (isCurrent(request)) {
				error.value = err;
			}
			logger.error(
				{ error: err, params: params.toString() },
				`Error fetching ${path}`,
			);
		} finally {
			if (isCurrent(request)) {
				isLoading.value = false;
			}
		}
	};

	onMounted(fetchData);

	watch(() => params.toString(), fetchData);

	return { data, fetchData, isLoading, error };
}

export function usePdcCallbackApi<T>(
	path: string,
): (options: RequestInit) => Promise<T> {
	return async (options: RequestInit): Promise<T> => {
		try {
			const { token } = useKeycloak();
			const url = new URL(path, API_URL);
			const res = await fetch(url.toString(), {
				...options,
				headers: {
					Authorization: `Bearer ${token}`,
					...Object.fromEntries(Object.entries(options.headers ?? {})),
				},
			}).then(throwIfNotOk);

			// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Assuming valid JSON response from API
			return (await res.json()) as T;
		} catch (error) {
			logger.error({ error, params: options }, `Error calling ${path}`);
			throw error;
		}
	};
}

export const MAX_PAGE_SIZE = 1000;
export const FIRST_PAGE = 1;
const FIRST_PAGE_COUNT = 1;

export interface EntityBundle<TEntry> {
	entries: TEntry[];
	total: number;
}

export const toPageParams = (
	page: number,
	pageSize: number,
): Record<string, string> => ({
	_page: page.toString(),
	_count: pageSize.toString(),
});

const pageNumbersAfterFirst = (total: number): number[] =>
	Array.from(
		{ length: Math.ceil(total / MAX_PAGE_SIZE) },
		(_, index) => FIRST_PAGE + index,
	).slice(FIRST_PAGE_COUNT);

export function useAllPdcEntries<TEntry>(
	path: string,
): ReturnType<typeof usePdcApi<EntityBundle<TEntry>>> {
	const data: Ref<EntityBundle<TEntry> | null> = ref(null);
	const isLoading = ref(true);
	const error: Ref<unknown> = ref(null);

	const fetchPage = async (page: number): Promise<EntityBundle<TEntry>> => {
		const params = new URLSearchParams(toPageParams(page, MAX_PAGE_SIZE));
		return await usePdcCallbackApi<EntityBundle<TEntry>>(
			`${path}?${params.toString()}`,
		)({ method: 'GET' });
	};

	const fetchData = async (): Promise<void> => {
		data.value = null;
		error.value = null;
		isLoading.value = true;
		try {
			const firstPage = await fetchPage(FIRST_PAGE);
			const laterPages = await Promise.all(
				pageNumbersAfterFirst(firstPage.total).map(fetchPage),
			);
			data.value = {
				entries: [firstPage, ...laterPages].flatMap(({ entries }) => entries),
				total: firstPage.total,
			};
		} catch (err) {
			error.value = err;
		} finally {
			isLoading.value = false;
		}
	};

	onMounted(fetchData);

	return { data, fetchData, isLoading, error };
}

export function useReactivePdcApi<T>(
	path: string,
	buildParams: () => URLSearchParams,
): ReturnType<typeof usePdcApi<T>> {
	const params = buildParams();
	const api = usePdcApi<T>(path, params, {
		ignoreSupersededResponses: true,
	});
	watch(
		() => buildParams().toString(),
		async () => {
			Array.from(params.keys()).forEach((key) => {
				params.delete(key);
			});
			buildParams().forEach((value, key) => {
				params.set(key, value);
			});
			await api.fetchData();
		},
	);
	return api;
}
