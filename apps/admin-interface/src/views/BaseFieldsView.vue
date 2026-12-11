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
} from '@pdc/components';
import { RouterLink } from 'vue-router';
import { PlusIcon } from '@heroicons/vue/24/outline';
import { ref, computed, h, nextTick, watch } from 'vue';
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

const {
	data: baseFields,
	isLoading: baseFieldsLoading,
	error: baseFieldsError,
	fetchData: fetchBaseFields,
} = useBaseFields(page, pageSize);

const loadedBaseFields = ref<BaseFieldBundle | null>(null);
const loadedPage = ref(FIRST_PAGE);
const loadedPageSize = ref(DEFAULT_BASE_FIELDS_PAGE_SIZE);
const pageLoadFailed = ref(false);
watch(baseFields, (bundle) => {
	if (bundle === null) return;
	const { value: requestedPage } = page;
	const { value: requestedPageSize } = pageSize;
	const lastPage = Math.max(
		Math.ceil(bundle.total / requestedPageSize),
		FIRST_PAGE,
	);
	if (requestedPage > lastPage) {
		page.value = lastPage;
		return;
	}
	loadedBaseFields.value = bundle;
	loadedPage.value = requestedPage;
	loadedPageSize.value = requestedPageSize;
});
watch(baseFieldsError, (error) => {
	if (error === null || loadedBaseFields.value === null) return;
	pageLoadFailed.value = true;
});
const retryFailedRequest = async (): Promise<void> => {
	pageLoadFailed.value = false;
	await fetchBaseFields();
};
interface PageRequest {
	page?: number;
	pageSize?: number;
}
let pendingPageRequest: PageRequest | null = null;
const isAlreadyRequested = (request: Required<PageRequest>): boolean =>
	request.page === page.value && request.pageSize === pageSize.value;
const sendPendingPageRequest = async (): Promise<void> => {
	if (pendingPageRequest === null) return;
	const request = {
		page: loadedPage.value,
		pageSize: loadedPageSize.value,
		...pendingPageRequest,
	};
	pendingPageRequest = null;
	if (isAlreadyRequested(request)) {
		if (pageLoadFailed.value || baseFieldsError.value !== null)
			await retryFailedRequest();
		return;
	}
	({ page: page.value, pageSize: pageSize.value } = request);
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
	queuePageRequest({ pageSize: requested ?? DEFAULT_BASE_FIELDS_PAGE_SIZE });
};
watch([page, pageSize], () => {
	pageLoadFailed.value = false;
});
const isLoadingNewResults = computed(
	() =>
		baseFieldsLoading.value &&
		(page.value !== loadedPage.value ||
			pageSize.value !== loadedPageSize.value),
);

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
			<div
				v-if="loadedBaseFields === null && baseFieldsError"
				class="base-fields-status"
			>
				<p>Error loading base fields</p>
				<CustomButton @click="retryFailedRequest">Try again</CustomButton>
			</div>
			<div
				v-else-if="loadedBaseFields === null && baseFieldsLoading"
				class="base-fields-status text-center py-8 text-gray-500"
			>
				<p>Loading base fields...</p>
			</div>
			<template v-else>
				<div v-if="pageLoadFailed" class="base-fields-status">
					<ErrorMessage
						message="Those base fields couldn't be loaded. Showing the last results that loaded."
					/>
					<CustomButton @click="retryFailedRequest">Try again</CustomButton>
				</div>
				<p
					v-if="isLoadingNewResults"
					class="base-fields-status text-gray-500"
					aria-live="polite"
				>
					Loading base fields…
				</p>
				<DataTable
					v-if="baseFieldsArray.length > 0"
					:page="loadedPage"
					:page-size="loadedPageSize"
					:data="baseFieldsArray"
					:columns="columns"
					:truncate="true"
					:enable-column-resizing="true"
					:enable-sorting="false"
					:page-size-options="BASE_FIELDS_PAGE_SIZE_OPTIONS"
					:row-count="loadedBaseFields?.total"
					@update:page="requestPage"
					@update:page-size="requestPageSize"
				/>
				<p v-else class="base-fields-status">No base fields found</p>
			</template>
		</PanelBody>
	</PanelComponent>
</template>

<style scoped>
.base-fields-status {
	margin: 0;
	padding: var(--accessible-spacing--1x);
}

.base-fields-status p {
	margin: 0;
}

div.base-fields-status {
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
