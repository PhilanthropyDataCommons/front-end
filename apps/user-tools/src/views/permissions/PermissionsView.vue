<script setup lang="tsx">
import {
	PanelComponent,
	PanelBody,
	PanelHeader,
	PanelHeaderAction,
	PanelHeaderActionsWrapper,
	PagedDataTable,
	EditIconLink,
	createColumnHelper,
	type SortingState,
} from '@pdc/components';
import { RouterLink } from 'vue-router';
import { PlusIcon } from '@heroicons/vue/24/outline';
import { computed, h } from 'vue';
import {
	usePagedPermissionGrants,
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
	resolveEntityLabel,
	type ContextEntityType,
	type PermissionGrantFilter,
	type PermissionGrantRow,
} from '../../permissionsHelpers';

const permissionGrants = usePagedPermissionGrants();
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

const requestSorting = (sorting: SortingState): void => {
	permissionGrants.requestCriteria({
		...permissionGrants.requested.criteria,
		sorting,
	});
};

const requestFilters = (filters: PermissionGrantFilter[]): void => {
	permissionGrants.requestCriteria({
		...permissionGrants.requested.criteria,
		filters,
	});
};

const hasLoadedFilters = computed(() =>
	permissionGrants.criteria.filters.some(Boolean),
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
				:filters="permissionGrants.requested.criteria.filters"
				:results-filtered="hasLoadedFilters"
				@update:filters="requestFilters"
			/>
			<PagedDataTable
				:source="permissionGrants"
				:columns="columns"
				:sorting="permissionGrants.criteria.sorting"
				entity-name="permissions"
				@update:sorting="requestSorting"
			>
				<template v-if="hasLoadedFilters" #empty>
					No permissions match these filters
				</template>
			</PagedDataTable>
		</PanelBody>
	</PanelComponent>
</template>

<style scoped>
:deep(.pencil-icon) {
	display: flex;
	align-items: center;
	justify-content: center;
}
</style>
