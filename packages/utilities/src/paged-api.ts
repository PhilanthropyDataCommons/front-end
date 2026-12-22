import { nextTick, ref, shallowReactive, shallowRef, watch } from 'vue';
import {
	FIRST_PAGE,
	toPageParams,
	useReactivePdcApi,
	type EntityBundle,
} from './api-hooks';

export const DEFAULT_PAGE_SIZE = 25;

type NoCriteria = Record<string, never>;

interface PagedQuery<TCriteria> {
	page: number;
	pageSize: number;
	criteria: TCriteria;
}

export interface PagedPdcApiOptions<TCriteria> {
	criteria: TCriteria;
	toParams: (criteria: TCriteria) => Record<string, string>;
	page?: number;
	pageSize?: number;
}

export interface PagedResults<TEntry> {
	readonly entries: TEntry[];
	readonly total: number | undefined;
	readonly page: number;
	readonly pageSize: number;
	readonly hasLoaded: boolean;
	readonly isLoading: boolean;
	readonly isLoadingNewResults: boolean;
	readonly hasError: boolean;
	readonly pageLoadFailed: boolean;
	requestPage: (requested: number | undefined) => void;
	requestPageSize: (requested: number | undefined) => void;
	retry: () => Promise<void>;
}

export interface PagedPdcApi<
	TEntry,
	TCriteria extends object = NoCriteria,
> extends PagedResults<TEntry> {
	readonly criteria: TCriteria;
	readonly requested: PagedQuery<TCriteria>;
	requestCriteria: (change: Partial<TCriteria>) => void;
}

const toComparableParams = (params: Record<string, string>): string =>
	JSON.stringify(
		Object.entries(params).sort(([first], [second]) =>
			first.localeCompare(second),
		),
	);

export function usePagedPdcApiWithCriteria<TEntry, TCriteria extends object>(
	path: string,
	{
		criteria: initialCriteria,
		toParams,
		page: initialPage = FIRST_PAGE,
		pageSize: defaultPageSize = DEFAULT_PAGE_SIZE,
	}: PagedPdcApiOptions<TCriteria>,
): PagedPdcApi<TEntry, TCriteria> {
	const requestedPage = ref(initialPage);
	const requestedPageSize = ref(defaultPageSize);
	const criteriaState = shallowReactive({
		requested: initialCriteria,
		loaded: initialCriteria,
	});

	const { data, isLoading, error, fetchData } = useReactivePdcApi<
		EntityBundle<TEntry>
	>(
		path,
		() =>
			new URLSearchParams({
				...toParams(criteriaState.requested),
				...toPageParams(requestedPage.value, requestedPageSize.value),
			}),
	);

	const loadedBundle = shallowRef<EntityBundle<TEntry> | null>(null);
	const loadedPage = ref(initialPage);
	const loadedPageSize = ref(defaultPageSize);
	const pageLoadFailed = ref(false);

	watch(data, (bundle) => {
		if (bundle === null) return;
		const { value: page } = requestedPage;
		const { value: pageSize } = requestedPageSize;
		const { requested: criteria } = criteriaState;
		const lastPage = Math.max(Math.ceil(bundle.total / pageSize), FIRST_PAGE);
		if (page > lastPage) {
			requestedPage.value = lastPage;
			return;
		}
		loadedBundle.value = bundle;
		loadedPage.value = page;
		loadedPageSize.value = pageSize;
		criteriaState.loaded = criteria;
	});

	watch(error, (failure) => {
		if (failure === null || loadedBundle.value === null) return;
		pageLoadFailed.value = true;
	});

	watch(
		[requestedPage, requestedPageSize, () => criteriaState.requested],
		() => {
			pageLoadFailed.value = false;
		},
	);

	const retry = async (): Promise<void> => {
		pageLoadFailed.value = false;
		await fetchData();
	};

	let pendingChange: Partial<PagedQuery<TCriteria>> | null = null;

	const isAlreadyRequested = (query: PagedQuery<TCriteria>): boolean =>
		query.page === requestedPage.value &&
		query.pageSize === requestedPageSize.value &&
		toComparableParams(toParams(query.criteria)) ===
			toComparableParams(toParams(criteriaState.requested));

	const sendPendingChange = async (): Promise<void> => {
		if (pendingChange === null) return;
		const query = {
			page: loadedPage.value,
			pageSize: loadedPageSize.value,
			criteria: criteriaState.requested,
			...pendingChange,
		};
		pendingChange = null;
		if (isAlreadyRequested(query)) {
			if (pageLoadFailed.value || error.value !== null) await retry();
			return;
		}
		({
			page: requestedPage.value,
			pageSize: requestedPageSize.value,
			criteria: criteriaState.requested,
		} = query);
	};

	const queueChange = (change: Partial<PagedQuery<TCriteria>>): void => {
		const isFirstChange = pendingChange === null;
		pendingChange = { ...pendingChange, ...change };
		if (isFirstChange) {
			void nextTick().then(sendPendingChange);
		}
	};

	const requestPage = (requested: number | undefined): void => {
		queueChange({ page: requested ?? FIRST_PAGE });
	};

	const requestPageSize = (requested: number | undefined): void => {
		queueChange({ pageSize: requested ?? defaultPageSize });
	};

	const requestCriteria = (change: Partial<TCriteria>): void => {
		queueChange({
			page: FIRST_PAGE,
			criteria: {
				...(pendingChange?.criteria ?? criteriaState.requested),
				...change,
			},
		});
	};

	return {
		get entries() {
			return loadedBundle.value?.entries ?? [];
		},
		get total() {
			return loadedBundle.value?.total;
		},
		get page() {
			return loadedPage.value;
		},
		get pageSize() {
			return loadedPageSize.value;
		},
		get criteria() {
			return criteriaState.loaded;
		},
		get requested() {
			return {
				page: requestedPage.value,
				pageSize: requestedPageSize.value,
				criteria: criteriaState.requested,
			};
		},
		get hasLoaded() {
			return loadedBundle.value !== null;
		},
		get isLoading() {
			return isLoading.value;
		},
		get isLoadingNewResults() {
			return (
				isLoading.value &&
				(requestedPage.value !== loadedPage.value ||
					requestedPageSize.value !== loadedPageSize.value ||
					criteriaState.requested !== criteriaState.loaded)
			);
		},
		get hasError() {
			return error.value !== null;
		},
		get pageLoadFailed() {
			return pageLoadFailed.value;
		},
		requestPage,
		requestPageSize,
		requestCriteria,
		retry,
	};
}

export function usePagedPdcApi<TEntry>(path: string): PagedPdcApi<TEntry> {
	return usePagedPdcApiWithCriteria<TEntry, NoCriteria>(path, {
		criteria: {},
		toParams: () => ({}),
	});
}
