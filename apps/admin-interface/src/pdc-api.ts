import {
	type usePdcApi,
	usePdcCallbackApi,
	useAllPdcEntries,
	usePagedPdcApi,
	type PagedPdcApi,
} from '@pdc/utilities';
import type { BaseField, BaseFieldBundle, WritableBaseField } from '@pdc/sdk';

export function usePagedBaseFields(): PagedPdcApi<BaseField> {
	return usePagedPdcApi<BaseField>('/baseFields');
}

export function useAllBaseFields(): ReturnType<
	typeof usePdcApi<BaseFieldBundle>
> {
	return useAllPdcEntries<BaseField>('/baseFields');
}

export const usePutBaseFieldsCallback = (shortCode: string) => {
	const api = usePdcCallbackApi<BaseField>(`/baseFields/${shortCode}`);
	return async (params: WritableBaseField) =>
		await api({
			method: 'PUT',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
			body: JSON.stringify(params),
		});
};
