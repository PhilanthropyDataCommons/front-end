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
} from '@pdc/components';
import { RouterLink } from 'vue-router';
import { PlusIcon } from '@heroicons/vue/24/outline';
import { h } from 'vue';
import { usePagedBaseFields } from '../pdc-api';
import type { BaseField } from '@pdc/sdk';

const baseFields = usePagedBaseFields();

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
			<PagedDataTable
				:source="baseFields"
				:columns="columns"
				entity-name="base fields"
				:truncate="true"
			/>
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
