import {
	type usePdcApi,
	usePdcCallbackApi,
	useAllPdcEntries,
	useReactivePdcApi,
} from '@pdc/utilities';
import { toValue, type MaybeRefOrGetter } from 'vue';
import type { BaseField, BaseFieldBundle, WritableBaseField } from '@pdc/sdk';

export function useBaseFields(
	page: MaybeRefOrGetter<number>,
	count: MaybeRefOrGetter<number>,
): ReturnType<typeof usePdcApi<BaseFieldBundle>> {
	return useReactivePdcApi<BaseFieldBundle>(
		'/baseFields',
		() =>
			new URLSearchParams({
				_page: toValue(page).toString(),
				_count: toValue(count).toString(),
			}),
	);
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
