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
import BulkUploadStatus from '../../components/bulk-upload/BulkUploadStatus.vue';
import { RouterLink } from 'vue-router';
import { PlusIcon } from '@heroicons/vue/24/outline';
import { ref, computed, h, watch } from 'vue';
import { useBulkUploads } from '../../pdc-api';
import { localizeDateTime } from '@pdc/utilities';
import type { BulkUploadTask, BulkUploadTaskBundle } from '@pdc/sdk';

const SMALL_PAGE_SIZE = 10;
const DEFAULT_BULK_UPLOADS_PAGE_SIZE = 25;
const LARGE_PAGE_SIZE = 50;
const LARGEST_PAGE_SIZE = 100;
const BULK_UPLOADS_PAGE_SIZE_OPTIONS = [
	SMALL_PAGE_SIZE,
	DEFAULT_BULK_UPLOADS_PAGE_SIZE,
	LARGE_PAGE_SIZE,
	LARGEST_PAGE_SIZE,
];
const FIRST_PAGE = 1;

const page = ref(FIRST_PAGE);
const pageSize = ref(DEFAULT_BULK_UPLOADS_PAGE_SIZE);

const { data: bulkUploads, isLoading, error } = useBulkUploads(page, pageSize);

const loadedBulkUploads = ref<BulkUploadTaskBundle | null>(null);
watch(bulkUploads, (bundle) => {
	if (bundle !== null) {
		loadedBulkUploads.value = bundle;
	}
});

const bulkUploadsArray = computed(() => loadedBulkUploads.value?.entries ?? []);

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
			<div v-if="error !== null">
				<p>Error loading bulk uploads</p>
			</div>
			<div
				v-else-if="loadedBulkUploads === null && isLoading"
				class="text-center py-8 text-gray-500"
			>
				<p>Loading bulk uploads...</p>
			</div>

			<DataTable
				v-else-if="bulkUploadsArray.length > 0"
				v-model:page="page"
				v-model:page-size="pageSize"
				:data="bulkUploadsArray"
				:columns="columns"
				:enable-column-resizing="true"
				:enable-sorting="false"
				:page-size-options="BULK_UPLOADS_PAGE_SIZE_OPTIONS"
				:row-count="loadedBulkUploads?.total"
			/>

			<div v-else>
				<p>No bulk uploads found</p>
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
