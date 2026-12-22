export interface PagedTableSource<TData> {
	readonly entries: TData[];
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
