import { nextTick, ref, shallowRef, watch } from 'vue';
import { useReactivePdcApi } from './api-hooks';

const FIRST_PAGE = 1;
const DEFAULT_PAGE_SIZE = 25;

interface PagedBundle<TEntry> {
	entries: TEntry[];
	total: number;
}

interface PageRequest {
	page?: number;
	pageSize?: number;
}

export interface PagedPdcApi<TEntry> {
	readonly entries: TEntry[];
	readonly total: number | undefined;
	readonly page: number;
	readonly pageSize: number;
	readonly hasLoaded: boolean;
	readonly isLoading: boolean;
	readonly isLoadingNewPage: boolean;
	readonly hasError: boolean;
	readonly pageLoadFailed: boolean;
	requestPage: (requested: number | undefined) => void;
	requestPageSize: (requested: number | undefined) => void;
	retry: () => Promise<void>;
}

export function usePagedPdcApi<TEntry>(
	path: string,
	defaultPageSize: number = DEFAULT_PAGE_SIZE,
): PagedPdcApi<TEntry> {
	const requestedPage = ref(FIRST_PAGE);
	const requestedPageSize = ref(defaultPageSize);

	const { data, isLoading, error, fetchData } = useReactivePdcApi<
		PagedBundle<TEntry>
	>(
		path,
		() =>
			new URLSearchParams({
				_page: requestedPage.value.toString(),
				_count: requestedPageSize.value.toString(),
			}),
	);

	const loadedBundle = shallowRef<PagedBundle<TEntry> | null>(null);
	const loadedPage = ref(FIRST_PAGE);
	const loadedPageSize = ref(defaultPageSize);
	const pageLoadFailed = ref(false);

	watch(data, (bundle) => {
		if (bundle === null) return;
		const { value: page } = requestedPage;
		const { value: pageSize } = requestedPageSize;
		const lastPage = Math.max(Math.ceil(bundle.total / pageSize), FIRST_PAGE);
		if (page > lastPage) {
			requestedPage.value = lastPage;
			return;
		}
		loadedBundle.value = bundle;
		loadedPage.value = page;
		loadedPageSize.value = pageSize;
	});

	watch(error, (failure) => {
		if (failure === null || loadedBundle.value === null) return;
		pageLoadFailed.value = true;
	});

	watch([requestedPage, requestedPageSize], () => {
		pageLoadFailed.value = false;
	});

	const retry = async (): Promise<void> => {
		pageLoadFailed.value = false;
		await fetchData();
	};

	let pendingRequest: PageRequest | null = null;

	const isAlreadyRequested = (request: Required<PageRequest>): boolean =>
		request.page === requestedPage.value &&
		request.pageSize === requestedPageSize.value;

	const sendPendingRequest = async (): Promise<void> => {
		if (pendingRequest === null) return;
		const request = {
			page: loadedPage.value,
			pageSize: loadedPageSize.value,
			...pendingRequest,
		};
		pendingRequest = null;
		if (isAlreadyRequested(request)) {
			if (pageLoadFailed.value || error.value !== null) await retry();
			return;
		}
		({ page: requestedPage.value, pageSize: requestedPageSize.value } =
			request);
	};

	const queueRequest = (change: PageRequest): void => {
		const isFirstChange = pendingRequest === null;
		pendingRequest = { ...pendingRequest, ...change };
		if (isFirstChange) {
			void nextTick().then(sendPendingRequest);
		}
	};

	const requestPage = (requested: number | undefined): void => {
		queueRequest({ page: requested ?? FIRST_PAGE });
	};

	const requestPageSize = (requested: number | undefined): void => {
		queueRequest({ pageSize: requested ?? defaultPageSize });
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
		get hasLoaded() {
			return loadedBundle.value !== null;
		},
		get isLoading() {
			return isLoading.value;
		},
		get isLoadingNewPage() {
			return (
				isLoading.value &&
				(requestedPage.value !== loadedPage.value ||
					requestedPageSize.value !== loadedPageSize.value)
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
		retry,
	};
}
