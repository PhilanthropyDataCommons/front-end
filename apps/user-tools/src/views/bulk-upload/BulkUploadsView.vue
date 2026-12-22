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
import BulkUploadStatus from '../../components/bulk-upload/BulkUploadStatus.vue';
import { RouterLink } from 'vue-router';
import { PlusIcon } from '@heroicons/vue/24/outline';
import { h } from 'vue';
import { usePagedBulkUploads } from '../../pdc-api';
import { localizeDateTime } from '@pdc/utilities';
import type { BulkUploadTask } from '@pdc/sdk';

const bulkUploads = usePagedBulkUploads();

const applicationFormLabel = ({
	applicationForm,
	applicationFormId,
}: BulkUploadTask): string => {
	const fallback = `Application Form #${applicationFormId}`;
	if (applicationForm === undefined) {
		return fallback;
	}
	// The SDK types name as `string`, but it can be null at runtime.
	// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- SDK type is incorrect, name can be null
	if (applicationForm.name === null) {
		return fallback;
	}
	return `${applicationForm.name} (v${applicationForm.version}, ID ${applicationForm.id})`;
};

const columnHelper = createColumnHelper<BulkUploadTask>();

const columns = [
	columnHelper.text('id', 'ID'),
	columnHelper.text('createdAt', 'Timestamp', {
		cell: (info) => localizeDateTime(info.getValue()),
	}),
	columnHelper.text('createdByUser', 'Uploader', {
		cell: (info) => info.getValue().keycloakUserName ?? '',
	}),
	columnHelper.text('applicationFormId', 'Application Form', {
		cell: ({ row: { original } }) => applicationFormLabel(original),
	}),
	columnHelper.display('recordsAdded', 'Records added', {
		cell: () => 'TBD',
		enableSorting: false,
	}),
	columnHelper.accessor('status', 'Result', {
		cell: (info) => h(BulkUploadStatus, { status: info.getValue() }),
	}),
	columnHelper.icon('edit', '', (row) =>
		h(EditIconLink, { to: `/bulk-uploads/${row.id}` }),
	),
];
</script>

<template>
	<PanelComponent>
		<PanelHeader>
			<h1>Bulk Uploads</h1>
			<PanelHeaderActionsWrapper>
				<PanelHeaderAction>
					<PlusIcon class="icon" />
					<RouterLink to="/bulk-uploads/add">New bulk upload</RouterLink>
				</PanelHeaderAction>
			</PanelHeaderActionsWrapper>
		</PanelHeader>
		<PanelBody>
			<PagedDataTable
				:source="bulkUploads"
				:columns="columns"
				entity-name="bulk uploads"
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
