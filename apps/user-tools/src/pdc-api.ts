import { usePdcApi, usePdcCallbackApi, throwIfNotOk } from '@pdc/utilities';
import { useKeycloak } from '@dsb-norge/vue-keycloak-js';
import { toValue, watch, type MaybeRefOrGetter } from 'vue';
import type {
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

export function useSources(
	page: number = DEFAULT_ENTITY_PAGE,
	count: number = DEFAULT_ENTITY_COUNT,
): ReturnType<typeof usePdcApi<SourceBundle>> {
	return usePdcApi<SourceBundle>(
		'/sources',
		new URLSearchParams({
			_page: page.toString(),
			_count: count.toString(),
		}),
	);
}

export function useFunders(
	page: number = DEFAULT_ENTITY_PAGE,
	count: number = DEFAULT_ENTITY_COUNT,
): ReturnType<typeof usePdcApi<FunderBundle>> {
	return usePdcApi<FunderBundle>(
		'/funders',
		new URLSearchParams({
			_page: page.toString(),
			_count: count.toString(),
		}),
	);
}

export function useBaseFields(
	page: number = DEFAULT_ENTITY_PAGE,
	count: number = DEFAULT_ENTITY_COUNT,
): ReturnType<typeof usePdcApi<BaseFieldBundle>> {
	return usePdcApi<BaseFieldBundle>(
		'/baseFields',
		new URLSearchParams({
			_page: page.toString(),
			_count: count.toString(),
		}),
	);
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

export function useApplicationForms(
	page: number = DEFAULT_ENTITY_PAGE,
	count: number = DEFAULT_ENTITY_COUNT,
): ReturnType<typeof usePdcApi<ApplicationFormBundle>> {
	return usePdcApi<ApplicationFormBundle>(
		'/applicationForms',
		new URLSearchParams({
			_page: page.toString(),
			_count: count.toString(),
		}),
	);
}

export function useOpportunities(
	page: number = DEFAULT_ENTITY_PAGE,
	count: number = DEFAULT_ENTITY_COUNT,
): ReturnType<typeof usePdcApi<OpportunityBundle>> {
	return usePdcApi<OpportunityBundle>(
		'/opportunities',
		new URLSearchParams({
			_page: page.toString(),
			_count: count.toString(),
		}),
	);
}

export async function useOpportunity(id: number): Promise<Opportunity> {
	const fetchOne = usePdcCallbackApi<Opportunity>(`/opportunities/${id}`);
	return await fetchOne({ method: 'GET' });
}

export function useChangemakers(
	page: number = DEFAULT_ENTITY_PAGE,
	count: number = DEFAULT_ENTITY_COUNT,
): ReturnType<typeof usePdcApi<ChangemakerBundle>> {
	return usePdcApi<ChangemakerBundle>(
		'/changemakers',
		new URLSearchParams({
			_page: page.toString(),
			_count: count.toString(),
		}),
	);
}

export function useDataProviders(
	page: number = DEFAULT_ENTITY_PAGE,
	count: number = DEFAULT_ENTITY_COUNT,
): ReturnType<typeof usePdcApi<DataProviderBundle>> {
	return usePdcApi<DataProviderBundle>(
		'/dataProviders',
		new URLSearchParams({
			_page: page.toString(),
			_count: count.toString(),
		}),
	);
}

export function useProposals(
	page: number = DEFAULT_ENTITY_PAGE,
	count: number = DEFAULT_ENTITY_COUNT,
): ReturnType<typeof usePdcApi<ProposalBundle>> {
	return usePdcApi<ProposalBundle>(
		'/proposals',
		new URLSearchParams({
			_page: page.toString(),
			_count: count.toString(),
		}),
	);
}
