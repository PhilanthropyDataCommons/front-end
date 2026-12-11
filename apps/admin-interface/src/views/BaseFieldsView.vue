<script setup lang="tsx">
import {
	PanelComponent,
	PanelBody,
	PanelHeader,
	PanelHeaderAction,
	PanelHeaderActionsWrapper,
	DataTable,
	EditIconLink,
	createColumnHelper,
} from '@pdc/components';
import { RouterLink } from 'vue-router';
import { PlusIcon } from '@heroicons/vue/24/outline';
import { ref, computed, h, watch } from 'vue';
import { useBaseFields } from '../pdc-api';
import type { BaseField, BaseFieldBundle } from '@pdc/sdk';

const SMALL_PAGE_SIZE = 10;
const DEFAULT_BASE_FIELDS_PAGE_SIZE = 25;
const LARGE_PAGE_SIZE = 50;
const LARGEST_PAGE_SIZE = 100;
const BASE_FIELDS_PAGE_SIZE_OPTIONS = [
	SMALL_PAGE_SIZE,
	DEFAULT_BASE_FIELDS_PAGE_SIZE,
	LARGE_PAGE_SIZE,
	LARGEST_PAGE_SIZE,
];
const FIRST_PAGE = 1;

const page = ref(FIRST_PAGE);
const pageSize = ref(DEFAULT_BASE_FIELDS_PAGE_SIZE);

const { data: baseFields, isLoading, error } = useBaseFields(page, pageSize);

const loadedBaseFields = ref<BaseFieldBundle | null>(null);
watch(baseFields, (bundle) => {
	if (bundle !== null) {
		loadedBaseFields.value = bundle;
	}
});

const baseFieldsArray = computed(() => loadedBaseFields.value?.entries ?? []);

const columnHelper = createColumnHelper<BaseField>();

const columns = [
	columnHelper.text('label', 'Label'),
	columnHelper.text('description', 'Description'),
	columnHelper.text('shortCode', 'Short code'),
	columnHelper.text('dataType', 'Data type'),
	columnHelper.text('category', 'Category'),
	columnHelper.text('valueRelevanceHours', 'Relevance Duration (hours)', {
		cell: (info) => String(info.getValue()),
	}),
	columnHelper.icon('edit', '', (row) =>
		h(EditIconLink, { to: `/basefields/${row.shortCode}` }, 'Edit'),
	),
];
</script>

<template>
	<PanelComponent>
		<PanelHeader>
			<h1>Base fields</h1>
			<PanelHeaderActionsWrapper>
				<PanelHeaderAction>
					<PlusIcon class="icon" />
					<RouterLink to="/basefields/add">New base field</RouterLink>
				</PanelHeaderAction>
			</PanelHeaderActionsWrapper>
		</PanelHeader>
		<PanelBody>
			<div v-if="error !== null">
				<p>Error loading base fields</p>
			</div>
			<div
				v-else-if="loadedBaseFields === null && isLoading"
				class="text-center py-8 text-gray-500"
			>
				<p>Loading base fields...</p>
			</div>

			<DataTable
				v-else-if="baseFieldsArray.length > 0"
				v-model:page="page"
				v-model:page-size="pageSize"
				:data="baseFieldsArray"
				:columns="columns"
				:truncate="true"
				:enable-column-resizing="true"
				:enable-sorting="false"
				:page-size-options="BASE_FIELDS_PAGE_SIZE_OPTIONS"
				:row-count="loadedBaseFields?.total"
			/>

			<div v-else>
				<p>No base fields found</p>
			</div>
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
