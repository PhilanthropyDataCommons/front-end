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
import {
	buildEntityLabelLookup,
	describePermissionGrantFilter,
	findPermissionGrantFilterField,
	humanLabel,
	isEntityLabelPending,
	isSamePermissionGrantFilter,
	isValidPermissionGrantFilterValue,
	resolveEntityLabel,
	toPermissionGrantSortParam,
	PERMISSION_GRANT_FILTER_FIELDS,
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
const filter = shallowRef<PermissionGrantFilter | null>(null);

const {
	data: permissionGrants,
	isLoading: permissionGrantsLoading,
	error: permissionGrantsError,
	fetchData: fetchPermissionGrants,
} = usePermissionGrants(
	page,
	pageSize,
	() => toPermissionGrantSortParam(sorting.value),
	(): Record<string, string> => {
		const { value: appliedFilter } = filter;
		return appliedFilter === null
			? {}
			: { [appliedFilter.param]: appliedFilter.value };
	},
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
const loadedFilter = shallowRef<PermissionGrantFilter | null>(null);
const pageLoadFailed = ref(false);
watch(permissionGrants, (bundle) => {
	if (bundle === null) return;
	const { value: requestedPage } = page;
	const { value: requestedPageSize } = pageSize;
	const { value: requestedSorting } = sorting;
	const { value: requestedFilter } = filter;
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
	loadedFilter.value = requestedFilter;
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
	filter?: PermissionGrantFilter | null;
}
let pendingPageRequest: PageRequest | null = null;
const isAlreadyRequested = (request: Required<PageRequest>): boolean =>
	request.page === page.value &&
	request.pageSize === pageSize.value &&
	toPermissionGrantSortParam(request.sorting) ===
		toPermissionGrantSortParam(sorting.value) &&
	isSamePermissionGrantFilter(request.filter, filter.value);
const sendPendingPageRequest = async (): Promise<void> => {
	if (pendingPageRequest === null) return;
	const request = {
		page: loadedPage.value,
		pageSize: loadedPageSize.value,
		sorting: loadedSorting.value,
		filter: loadedFilter.value,
		...pendingPageRequest,
	};
	pendingPageRequest = null;
	if (isAlreadyRequested(request)) {
		if (pageLoadFailed.value) await retryFailedRequest();
		return;
	}
	({
		page: page.value,
		pageSize: pageSize.value,
		sorting: sorting.value,
		filter: filter.value,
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
watch([page, pageSize, sorting, filter], () => {
	pageLoadFailed.value = false;
});
const isLoadingNewResults = computed(
	() =>
		permissionGrantsLoading.value &&
		(page.value !== loadedPage.value ||
			pageSize.value !== loadedPageSize.value ||
			sorting.value !== loadedSorting.value ||
			filter.value !== loadedFilter.value),
);

const [DEFAULT_FILTER_FIELD] = PERMISSION_GRANT_FILTER_FIELDS;
const filterParam = ref(DEFAULT_FILTER_FIELD?.param ?? '');
const filterValue = ref('');
const filterField = computed(() =>
	findPermissionGrantFilterField(filterParam.value),
);
const trimmedFilterValue = computed(() => filterValue.value.trim());
const isFilterValueValid = computed(
	() =>
		filterField.value !== undefined &&
		isValidPermissionGrantFilterValue(
			filterField.value,
			trimmedFilterValue.value,
		),
);
const showFilterValueHint = computed(
	() =>
		filterField.value?.options === undefined &&
		trimmedFilterValue.value !== '' &&
		!isFilterValueValid.value,
);
watch(filterParam, () => {
	filterValue.value = '';
});
const applyFilter = (): void => {
	if (!isFilterValueValid.value) return;
	queuePageRequest({
		page: FIRST_PAGE,
		filter: { param: filterParam.value, value: trimmedFilterValue.value },
	});
};
const clearFilter = (): void => {
	filterValue.value = '';
	queuePageRequest({ page: FIRST_PAGE, filter: null });
};
const appliedFilterDescription = computed(() => {
	const { value: appliedFilter } = loadedFilter;
	return appliedFilter === null
		? null
		: describePermissionGrantFilter(appliedFilter);
});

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
			<form class="permissions-filter" @submit.prevent="applyFilter">
				<label class="permissions-filter-control">
					<span>Filter by</span>
					<select v-model="filterParam">
						<option
							v-for="field in PERMISSION_GRANT_FILTER_FIELDS"
							:key="field.param"
							:value="field.param"
						>
							{{ field.label }}
						</option>
					</select>
				</label>
				<label class="permissions-filter-control">
					<span>Value</span>
					<select v-if="filterField?.options" v-model="filterValue">
						<option value="" disabled>Select a value</option>
						<option
							v-for="option in filterField.options"
							:key="option.value"
							:value="option.value"
						>
							{{ option.label }}
						</option>
					</select>
					<input
						v-else
						v-model="filterValue"
						type="text"
						:placeholder="
							filterField?.acceptsMe ? 'Keycloak UUID or “me”' : 'Keycloak UUID'
						"
						:aria-invalid="showFilterValueHint"
					/>
				</label>
				<CustomButton submit color="blue" :disabled="!isFilterValueValid">
					Apply filter
				</CustomButton>
				<CustomButton
					:disabled="filter === null && filterValue === ''"
					@click="clearFilter"
				>
					Clear
				</CustomButton>
			</form>
			<p v-if="showFilterValueHint" class="text-gray-500" role="status">
				Enter a full Keycloak UUID{{
					filterField?.acceptsMe ? ' or “me”' : ''
				}}
				to filter by {{ filterField?.label.toLowerCase() }}.
			</p>
			<p v-if="appliedFilterDescription !== null" aria-live="polite">
				Filtered by {{ appliedFilterDescription }}
			</p>
			<div v-if="loadedPermissionGrants === null && permissionGrantsError">
				<p>Error loading permissions</p>
			</div>
			<div
				v-else-if="loadedPermissionGrants === null && permissionGrantsLoading"
				class="text-center py-8 text-gray-500"
			>
				<p>Loading permissions...</p>
			</div>
			<template v-else>
				<ErrorMessage
					v-if="pageLoadFailed"
					message="Those permissions couldn't be loaded. Showing the last results that loaded."
				/>
				<p v-if="isLoadingNewResults" class="text-gray-500" aria-live="polite">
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
				<p v-else-if="loadedFilter !== null">
					No permissions match this filter
				</p>
				<p v-else>No permissions found</p>
			</template>
		</PanelBody>
	</PanelComponent>
</template>

<style scoped>
.permissions-filter {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	gap: var(--accessible-spacing--1x);
	margin-bottom: var(--accessible-spacing--1x);
}

.permissions-filter-control {
	display: flex;
	flex-direction: column;
	gap: var(--fixed-spacing--halfx);
}

.permissions-filter-control select,
.permissions-filter-control input {
	border: 2px solid var(--color--gray--light);
	border-radius: var(--fixed-spacing--halfx);
	background: white;
	min-width: 16rem;
	height: var(--button--height);
	padding: 0 10px;
	font-size: var(--font-size);
}

:deep(.pencil-icon) {
	display: flex;
	align-items: center;
	justify-content: center;
}
</style>
