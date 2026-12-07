<script setup lang="tsx">
import {
	PanelComponent,
	PanelBody,
	PanelHeader,
	PanelHeaderAction,
	PanelHeaderActionsWrapper,
	DataTable,
	EditIconLink,
	ErrorMessage,
	CustomButton,
	createColumnHelper,
	type SortingState,
} from '@pdc/components';
import { RouterLink } from 'vue-router';
import { PlusIcon } from '@heroicons/vue/24/outline';
import { ref, shallowRef, computed, h, nextTick, watch } from 'vue';
import {
	usePermissionGrants,
	useChangemakers,
	useFunders,
	useDataProviders,
	useOpportunities,
	useApplicationForms,
	useSources,
} from '../../pdc-api';
import PermissionGrantFilterBar from '../../components/permissions/PermissionGrantFilterBar.vue';
import {
	buildEntityLabelLookup,
	humanLabel,
	isEntityLabelPending,
	isSamePermissionGrantFilters,
	resolveEntityLabel,
	toPermissionGrantFilterParams,
	toPermissionGrantSortParam,
	type ContextEntityType,
	type PermissionGrantFilter,
	type PermissionGrantRow,
} from '../../permissionsHelpers';

const SMALL_PAGE_SIZE = 10;
const DEFAULT_PERMISSIONS_PAGE_SIZE = 25;
const LARGE_PAGE_SIZE = 50;
const LARGEST_PAGE_SIZE = 100;
const PERMISSIONS_PAGE_SIZE_OPTIONS = [
	SMALL_PAGE_SIZE,
	DEFAULT_PERMISSIONS_PAGE_SIZE,
	LARGE_PAGE_SIZE,
	LARGEST_PAGE_SIZE,
];
const FIRST_PAGE = 1;

const page = ref(FIRST_PAGE);
const pageSize = ref(DEFAULT_PERMISSIONS_PAGE_SIZE);
const sorting = shallowRef<SortingState>([]);
const filters = shallowRef<PermissionGrantFilter[]>([]);

const {
	data: permissionGrants,
	isLoading: permissionGrantsLoading,
	error: permissionGrantsError,
	fetchData: fetchPermissionGrants,
} = usePermissionGrants(
	page,
	pageSize,
	() => toPermissionGrantSortParam(sorting.value),
	() => toPermissionGrantFilterParams(filters.value),
);
const { data: changemakers, isLoading: changemakersLoading } =
	useChangemakers();
const { data: funders, isLoading: fundersLoading } = useFunders();
const { data: dataProviders, isLoading: dataProvidersLoading } =
	useDataProviders();
const { data: opportunities, isLoading: opportunitiesLoading } =
	useOpportunities();
const { data: applicationForms, isLoading: applicationFormsLoading } =
	useApplicationForms();
const { data: sources, isLoading: sourcesLoading } = useSources();

const loadedPermissionGrants = ref<typeof permissionGrants.value>(null);
const loadedPage = ref(FIRST_PAGE);
const loadedPageSize = ref(DEFAULT_PERMISSIONS_PAGE_SIZE);
const loadedSorting = shallowRef<SortingState>([]);
const loadedFilters = shallowRef<PermissionGrantFilter[]>([]);
const pageLoadFailed = ref(false);
watch(permissionGrants, (bundle) => {
	if (bundle === null) return;
	const { value: requestedPage } = page;
	const { value: requestedPageSize } = pageSize;
	const { value: requestedSorting } = sorting;
	const { value: requestedFilters } = filters;
	const lastPage = Math.max(
		Math.ceil(bundle.total / requestedPageSize),
		FIRST_PAGE,
	);
	if (requestedPage > lastPage) {
		page.value = lastPage;
		return;
	}
	loadedPermissionGrants.value = bundle;
	loadedPage.value = requestedPage;
	loadedPageSize.value = requestedPageSize;
	loadedSorting.value = requestedSorting;
	loadedFilters.value = requestedFilters;
});
watch(permissionGrantsError, (error) => {
	if (error === null || loadedPermissionGrants.value === null) return;
	pageLoadFailed.value = true;
});
const retryFailedRequest = async (): Promise<void> => {
	pageLoadFailed.value = false;
	await fetchPermissionGrants();
};
interface PageRequest {
	page?: number;
	pageSize?: number;
	sorting?: SortingState;
	filters?: PermissionGrantFilter[];
}
let pendingPageRequest: PageRequest | null = null;
const isAlreadyRequested = (request: Required<PageRequest>): boolean =>
	request.page === page.value &&
	request.pageSize === pageSize.value &&
	toPermissionGrantSortParam(request.sorting) ===
		toPermissionGrantSortParam(sorting.value) &&
	isSamePermissionGrantFilters(request.filters, filters.value);
const sendPendingPageRequest = async (): Promise<void> => {
	if (pendingPageRequest === null) return;
	const request = {
		page: loadedPage.value,
		pageSize: loadedPageSize.value,
		sorting: sorting.value,
		filters: filters.value,
		...pendingPageRequest,
	};
	pendingPageRequest = null;
	if (isAlreadyRequested(request)) {
		if (pageLoadFailed.value || permissionGrantsError.value !== null)
			await retryFailedRequest();
		return;
	}
	({
		page: page.value,
		pageSize: pageSize.value,
		sorting: sorting.value,
		filters: filters.value,
	} = request);
};
const queuePageRequest = (change: PageRequest): void => {
	const isFirstChange = pendingPageRequest === null;
	pendingPageRequest = { ...pendingPageRequest, ...change };
	if (isFirstChange) {
		void nextTick().then(sendPendingPageRequest);
	}
};
const requestPage = (requested: number | undefined): void => {
	queuePageRequest({ page: requested ?? FIRST_PAGE });
};
const requestPageSize = (requested: number | undefined): void => {
	queuePageRequest({ pageSize: requested ?? DEFAULT_PERMISSIONS_PAGE_SIZE });
};
const requestSorting = (requested: SortingState | undefined): void => {
	queuePageRequest({ page: FIRST_PAGE, sorting: requested ?? [] });
};
watch([page, pageSize, sorting, filters], () => {
	pageLoadFailed.value = false;
});
const isLoadingNewResults = computed(
	() =>
		permissionGrantsLoading.value &&
		(page.value !== loadedPage.value ||
			pageSize.value !== loadedPageSize.value ||
			sorting.value !== loadedSorting.value ||
			filters.value !== loadedFilters.value),
);

const requestFilters = (requested: PermissionGrantFilter[]): void => {
	queuePageRequest({ page: FIRST_PAGE, filters: requested });
};
const hasLoadedFilters = computed(() => loadedFilters.value.some(Boolean));

const permissionGrantsArray = computed<PermissionGrantRow[]>(
	() => loadedPermissionGrants.value?.entries ?? [],
);

const entityLabelLookup = computed(() =>
	buildEntityLabelLookup({
		changemaker: changemakers.value?.entries,
		funder: funders.value?.entries,
		dataProvider: dataProviders.value?.entries,
		opportunity: opportunities.value?.entries,
		applicationForm: applicationForms.value?.entries,
		source: sources.value?.entries,
	}),
);

const labelEntityLoading = [
	['changemaker', changemakersLoading],
	['funder', fundersLoading],
	['dataProvider', dataProvidersLoading],
	['opportunity', opportunitiesLoading],
	['applicationForm', applicationFormsLoading],
	['source', sourcesLoading],
] as const satisfies ReadonlyArray<readonly [ContextEntityType, unknown]>;

const loadingEntityTypes = computed(
	() =>
		new Set(
			labelEntityLoading
				.filter(([, loading]) => loading.value)
				.map(([type]) => type),
		),
);

const columnHelper = createColumnHelper<PermissionGrantRow>();

const columns = [
	columnHelper.text('id', 'Id'),
	columnHelper.accessor('granteeType', 'Grantee Type', {
		cell: (info) => {
			const granteeType = info.getValue();
			return typeof granteeType === 'string' ? humanLabel(granteeType) : '';
		},
	}),
	columnHelper.accessor('contextEntityType', 'Context Entity', {
		cell: (info) => humanLabel(info.getValue()),
	}),
	columnHelper.display('entityLabel', 'Entity Label', {
		cell: (info) => {
			const {
				row: { original: row },
			} = info;
			if (isEntityLabelPending(row, loadingEntityTypes.value)) {
				return h(
					'span',
					{ class: 'text-gray-500', 'aria-busy': 'true' },
					'Loading…',
				);
			}
			return resolveEntityLabel(row, entityLabelLookup.value);
		},
		enableSorting: false,
	}),
	columnHelper.accessor('scope', 'Scope', {
		cell: (info) => info.getValue().map(humanLabel).join(', '),
		enableSorting: false,
	}),
	columnHelper.accessor('verbs', 'Verbs', {
		cell: (info) => info.getValue().map(humanLabel).join(', '),
		enableSorting: false,
	}),
	columnHelper.text('createdByUser.keycloakUserName', 'Created By', {
		id: 'createdByUserName',
	}),
	columnHelper.icon('edit', '', (row) =>
		h(EditIconLink, { to: `/permissions/${String(row.id ?? '')}` }),
	),
];
</script>

<template>
	<PanelComponent>
		<PanelHeader>
			<h1>Permissions</h1>
			<PanelHeaderActionsWrapper>
				<PanelHeaderAction>
					<PlusIcon class="icon" />
					<RouterLink to="/permissions/add">New permission grant</RouterLink>
				</PanelHeaderAction>
			</PanelHeaderActionsWrapper>
		</PanelHeader>
		<PanelBody>
			<PermissionGrantFilterBar
				:filters="filters"
				:results-filtered="hasLoadedFilters"
				@update:filters="requestFilters"
			/>
			<div
				v-if="loadedPermissionGrants === null && permissionGrantsError"
				class="permissions-status"
			>
				<p>Error loading permissions</p>
				<CustomButton @click="retryFailedRequest">Try again</CustomButton>
			</div>
			<div
				v-else-if="loadedPermissionGrants === null && permissionGrantsLoading"
				class="permissions-status text-center py-8 text-gray-500"
			>
				<p>Loading permissions...</p>
			</div>
			<template v-else>
				<div v-if="pageLoadFailed" class="permissions-status">
					<ErrorMessage
						message="Those permissions couldn't be loaded. Showing the last results that loaded."
					/>
					<CustomButton @click="retryFailedRequest">Try again</CustomButton>
				</div>
				<p
					v-if="isLoadingNewResults"
					class="permissions-status text-gray-500"
					aria-live="polite"
				>
					Loading permissions…
				</p>
				<DataTable
					v-if="permissionGrantsArray.length > 0"
					:page="loadedPage"
					:sorting="loadedSorting"
					:data="permissionGrantsArray"
					:columns="columns"
					:enable-column-resizing="true"
					:manual-sorting="true"
					:page-size="loadedPageSize"
					:page-size-options="PERMISSIONS_PAGE_SIZE_OPTIONS"
					:row-count="loadedPermissionGrants?.total"
					@update:page="requestPage"
					@update:page-size="requestPageSize"
					@update:sorting="requestSorting"
				/>
				<p v-else-if="hasLoadedFilters" class="permissions-status">
					No permissions match these filters
				</p>
				<p v-else class="permissions-status">No permissions found</p>
			</template>
		</PanelBody>
	</PanelComponent>
</template>

<style scoped>
.permissions-status {
	margin: 0;
	padding: var(--accessible-spacing--1x);
}

.permissions-status p {
	margin: 0;
}

div.permissions-status {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: var(--accessible-spacing--1x);
}

:deep(.pencil-icon) {
	display: flex;
	align-items: center;
	justify-content: center;
}
</style>
