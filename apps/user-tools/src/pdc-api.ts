import { usePdcApi, usePdcCallbackApi, throwIfNotOk } from '@pdc/utilities';
import { useKeycloak } from '@dsb-norge/vue-keycloak-js';
import {
	onMounted,
	ref,
	toValue,
	watch,
	type MaybeRefOrGetter,
	type Ref,
} from 'vue';
import type {
	ApplicationForm,
	BaseField,
	Changemaker,
	DataProvider,
	Funder,
	Proposal,
	BulkUploadTaskBundle,
	Source,
	ModelFile,
	WritableModelFile,
	PresignedPost,
	WritableBulkUploadTask,
	BulkUploadTask,
	SourceBundle,
	FunderBundle,
	BaseFieldBundle,
	ApplicationFormBundle,
	OpportunityBundle,
	Opportunity,
	PermissionGrant,
	PermissionGrantBundle,
	ChangemakerBundle,
	DataProviderBundle,
	ProposalBundle,
} from '@pdc/sdk';
import type { WritablePermissionGrantPayload } from './permissionsHelpers';

export type FileUploadResponse = ModelFile & {
	presignedPost: PresignedPost;
};

const DEFAULT_ENTITY_PAGE = 1;
const MAX_PAGE_SIZE = 1000;
const DEFAULT_ENTITY_COUNT = MAX_PAGE_SIZE;

interface EntityBundle<TEntry> {
	entries: TEntry[];
	total: number;
}

const FIRST_PAGE_COUNT = 1;

const pageNumbersAfterFirst = (total: number): number[] =>
	Array.from(
		{ length: Math.ceil(total / MAX_PAGE_SIZE) },
		(_, index) => DEFAULT_ENTITY_PAGE + index,
	).slice(FIRST_PAGE_COUNT);

function useAllPdcEntries<TEntry>(
	path: string,
): ReturnType<typeof usePdcApi<EntityBundle<TEntry>>> {
	const data: Ref<EntityBundle<TEntry> | null> = ref(null);
	const isLoading = ref(true);
	const error: Ref<unknown> = ref(null);

	const fetchPage = async (page: number): Promise<EntityBundle<TEntry>> => {
		const params = new URLSearchParams({
			_page: page.toString(),
			_count: MAX_PAGE_SIZE.toString(),
		});
		return await usePdcCallbackApi<EntityBundle<TEntry>>(
			`${path}?${params.toString()}`,
		)({ method: 'GET' });
	};

	const fetchData = async (): Promise<void> => {
		data.value = null;
		error.value = null;
		isLoading.value = true;
		try {
			const firstPage = await fetchPage(DEFAULT_ENTITY_PAGE);
			const laterPages = await Promise.all(
				pageNumbersAfterFirst(firstPage.total).map(fetchPage),
			);
			data.value = {
				entries: [firstPage, ...laterPages].flatMap(({ entries }) => entries),
				total: firstPage.total,
			};
		} catch (err) {
			error.value = err;
		} finally {
			isLoading.value = false;
		}
	};

	onMounted(fetchData);

	return { data, fetchData, isLoading, error };
}

function useReactivePdcApi<T>(
	path: string,
	buildParams: () => URLSearchParams,
): ReturnType<typeof usePdcApi<T>> {
	const params = buildParams();
	const api = usePdcApi<T>(path, params, {
		ignoreSupersededResponses: true,
	});
	watch(
		() => buildParams().toString(),
		async () => {
			Array.from(params.keys()).forEach((key) => {
				params.delete(key);
			});
			buildParams().forEach((value, key) => {
				params.set(key, value);
			});
			await api.fetchData();
		},
	);
	return api;
}

export function useBulkUploads(
	page: MaybeRefOrGetter<number> = DEFAULT_ENTITY_PAGE,
	count: MaybeRefOrGetter<number> = DEFAULT_ENTITY_COUNT,
): ReturnType<typeof usePdcApi<BulkUploadTaskBundle>> {
	return useReactivePdcApi<BulkUploadTaskBundle>(
		'/tasks/bulkUploads',
		() =>
			new URLSearchParams({
				_page: toValue(page).toString(),
				_count: toValue(count).toString(),
			}),
	);
}

export function usePermissionGrants(
	page: MaybeRefOrGetter<number> = DEFAULT_ENTITY_PAGE,
	count: MaybeRefOrGetter<number> = DEFAULT_ENTITY_COUNT,
	sort?: MaybeRefOrGetter<string | undefined>,
	filters: MaybeRefOrGetter<Record<string, string>> = {},
): ReturnType<typeof usePdcApi<PermissionGrantBundle>> {
	return useReactivePdcApi<PermissionGrantBundle>('/permissionGrants', () => {
		const built = new URLSearchParams({
			...toValue(filters),
			_page: toValue(page).toString(),
			_count: toValue(count).toString(),
		});
		const sortValue = toValue(sort);
		if (sortValue !== undefined) built.set('_sort', sortValue);
		return built;
	});
}

export const useCreatePermissionGrantCallback = () => {
	const api = usePdcCallbackApi<PermissionGrant>('/permissionGrants');
	return async (params: WritablePermissionGrantPayload) =>
		await api({
			method: 'POST',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
			body: JSON.stringify(params),
		});
};

export async function usePermissionGrant(id: number): Promise<PermissionGrant> {
	const fetchOne = usePdcCallbackApi<PermissionGrant>(
		`/permissionGrants/${id.toString()}`,
	);
	return await fetchOne({ method: 'GET' });
}

export const useUpdatePermissionGrantCallback = (id: number) => {
	const api = usePdcCallbackApi<PermissionGrant>(
		`/permissionGrants/${id.toString()}`,
	);
	return async (params: WritablePermissionGrantPayload) =>
		await api({
			method: 'PUT',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
			body: JSON.stringify(params),
		});
};

export const useDeletePermissionGrantCallback =
	(id: number) => async (): Promise<void> => {
		const { token } = useKeycloak();
		const url = new URL(
			`/permissionGrants/${id.toString()}`,
			import.meta.env.VITE_API_URL,
		);
		await fetch(url.toString(), {
			method: 'DELETE',
			headers: { Authorization: `Bearer ${token}` },
		}).then(throwIfNotOk);
	};

export function useSystemSource(): ReturnType<typeof usePdcApi<Source>> {
	return usePdcApi<Source>('/sources/1');
}

export const useFileUploadCallback = () => {
	const api = usePdcCallbackApi<FileUploadResponse>('/files');
	return async (params: Omit<WritableModelFile, 'downloadUrl'>) =>
		await api({
			method: 'POST',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
			body: JSON.stringify(params),
		});
};

const isStringOrBlob = (value: unknown): value is string | Blob =>
	typeof value === 'string' || value instanceof Blob;

export const uploadUsingPresignedPost = async (
	file: File,
	presignedPost: PresignedPost,
): Promise<Response> => {
	const formData = new FormData();
	Object.entries(presignedPost.fields).forEach(([key, value]) => {
		if (isStringOrBlob(value)) {
			formData.append(key, value);
		}
	});
	formData.append(
		'Content-Type',
		file.type === '' ? 'application/octet-stream' : file.type,
	);
	formData.append('file', file);
	return await fetch(presignedPost.url, {
		method: 'POST',
		body: formData,
	}).then(throwIfNotOk);
};

export const useRegisterBulkUploadCallback = () => {
	const api = usePdcCallbackApi<BulkUploadTask>('/tasks/bulkUploads');
	return async (params: WritableBulkUploadTask) =>
		await api({
			method: 'POST',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
			body: JSON.stringify(params),
		});
};

export function useSources(): ReturnType<typeof usePdcApi<SourceBundle>> {
	return useAllPdcEntries<Source>('/sources');
}

export function useFunders(): ReturnType<typeof usePdcApi<FunderBundle>> {
	return useAllPdcEntries<Funder>('/funders');
}

export function useBaseFields(): ReturnType<typeof usePdcApi<BaseFieldBundle>> {
	return useAllPdcEntries<BaseField>('/baseFields');
}

const REVOKE_URL_TIMEOUT = 100;

export async function downloadApplicationFormCsv(id: number): Promise<void> {
	const { token } = useKeycloak();
	const url = new URL(
		`/applicationForms/${id}/proposalDataCsv`,
		import.meta.env.VITE_API_URL,
	);
	const res = await fetch(url.toString(), {
		headers: { Authorization: `Bearer ${token}` },
	}).then(throwIfNotOk);

	const blob = await res.blob();
	const objectUrl = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = objectUrl;
	link.download = `application-form-${id}-proposal-data.csv`;

	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	setTimeout(() => {
		URL.revokeObjectURL(objectUrl);
	}, REVOKE_URL_TIMEOUT);
}

export function useApplicationForms(): ReturnType<
	typeof usePdcApi<ApplicationFormBundle>
> {
	return useAllPdcEntries<ApplicationForm>('/applicationForms');
}

export function useOpportunities(): ReturnType<
	typeof usePdcApi<OpportunityBundle>
> {
	return useAllPdcEntries<Opportunity>('/opportunities');
}

export async function useOpportunity(id: number): Promise<Opportunity> {
	const fetchOne = usePdcCallbackApi<Opportunity>(`/opportunities/${id}`);
	return await fetchOne({ method: 'GET' });
}

export function useChangemakers(): ReturnType<
	typeof usePdcApi<ChangemakerBundle>
> {
	return useAllPdcEntries<Changemaker>('/changemakers');
}

export function useDataProviders(): ReturnType<
	typeof usePdcApi<DataProviderBundle>
> {
	return useAllPdcEntries<DataProvider>('/dataProviders');
}

export function useProposals(): ReturnType<typeof usePdcApi<ProposalBundle>> {
	return useAllPdcEntries<Proposal>('/proposals');
}
