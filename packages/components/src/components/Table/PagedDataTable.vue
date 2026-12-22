<script setup lang="ts" generic="TData extends RowData">
import type { ColumnDef, RowData, SortingState } from '@tanstack/vue-table';
import CustomButton from '../CustomButton.vue';
import ErrorMessage from '../ErrorMessage.vue';
import DataTable from './DataTable.vue';
import type { DataTableFeatures } from './features';
import type { PagedTableSource } from './pagedTableSource';

const SMALL_PAGE_SIZE = 10;
const MEDIUM_PAGE_SIZE = 25;
const LARGE_PAGE_SIZE = 50;
const LARGEST_PAGE_SIZE = 100;
const PAGE_SIZE_OPTIONS = [
	SMALL_PAGE_SIZE,
	MEDIUM_PAGE_SIZE,
	LARGE_PAGE_SIZE,
	LARGEST_PAGE_SIZE,
];

const props = withDefaults(
	defineProps<{
		source: PagedTableSource<TData>;
		// eslint-disable-next-line @typescript-eslint/no-explicit-any -- needed for generic column definitions
		columns: Array<ColumnDef<DataTableFeatures, TData, any>>;
		entityName: string;
		truncate?: boolean;
		sorting?: SortingState;
	}>(),
	{ truncate: false, sorting: undefined },
);

const emit = defineEmits<{
	'update:sorting': [sorting: SortingState];
}>();

const NO_SORTING: SortingState = [];
</script>

<template>
	<div
		v-if="!props.source.hasLoaded && props.source.hasError"
		class="paged-data-table-status"
	>
		<p>Error loading {{ props.entityName }}</p>
		<CustomButton @click="props.source.retry">Try again</CustomButton>
	</div>
	<p
		v-else-if="!props.source.hasLoaded && props.source.isLoading"
		class="paged-data-table-status paged-data-table-first-load"
	>
		Loading {{ props.entityName }}...
	</p>
	<template v-else>
		<div v-if="props.source.pageLoadFailed" class="paged-data-table-status">
			<ErrorMessage
				:message="`Those ${props.entityName} couldn't be loaded. Showing the last results that loaded.`"
			/>
			<CustomButton @click="props.source.retry">Try again</CustomButton>
		</div>
		<p
			v-if="props.source.isLoadingNewResults"
			class="paged-data-table-status paged-data-table-loading"
			aria-live="polite"
		>
			Loading {{ props.entityName }}…
		</p>
		<DataTable
			v-if="props.source.entries.length > 0"
			:page="props.source.page"
			:page-size="props.source.pageSize"
			:data="props.source.entries"
			:columns="props.columns"
			:truncate="props.truncate"
			:enable-column-resizing="true"
			:enable-sorting="props.sorting !== undefined"
			:manual-sorting="true"
			:sorting="props.sorting ?? NO_SORTING"
			:page-size-options="PAGE_SIZE_OPTIONS"
			:row-count="props.source.total"
			@update:page="props.source.requestPage"
			@update:page-size="props.source.requestPageSize"
			@update:sorting="emit('update:sorting', $event ?? NO_SORTING)"
		/>
		<p v-else class="paged-data-table-status">
			<slot name="empty">No {{ props.entityName }} found</slot>
		</p>
	</template>
</template>

<style scoped>
.paged-data-table-status {
	margin: 0;
	padding: var(--accessible-spacing--1x);
}

.paged-data-table-status p {
	margin: 0;
}

div.paged-data-table-status {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: var(--accessible-spacing--1x);
}

.paged-data-table-first-load {
	text-align: center;
}

.paged-data-table-first-load,
.paged-data-table-loading {
	color: var(--color--gray--medium-dark);
}
</style>
