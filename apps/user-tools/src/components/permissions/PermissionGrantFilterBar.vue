<script setup lang="ts">
import { CustomButton } from '@pdc/components';
import { XMarkIcon } from '@heroicons/vue/24/outline';
import { ref, computed, watch } from 'vue';
import {
	describePermissionGrantFilter,
	findPermissionGrantFilterField,
	isValidPermissionGrantFilterValue,
	withPermissionGrantFilter,
	withoutPermissionGrantFilter,
	PERMISSION_GRANT_FILTER_FIELDS,
	type PermissionGrantFilter,
} from '../../permissionsHelpers';

const props = defineProps<{
	filters: PermissionGrantFilter[];
	resultsFiltered: boolean;
}>();

const emit = defineEmits<{
	'update:filters': [filters: PermissionGrantFilter[]];
}>();

const [DEFAULT_FILTER_FIELD] = PERMISSION_GRANT_FILTER_FIELDS;
const filterParam = ref(DEFAULT_FILTER_FIELD?.param ?? '');
const filterValue = ref('');
const filterField = computed(() =>
	findPermissionGrantFilterField(filterParam.value),
);
const trimmedFilterValue = computed(() => filterValue.value.trim());
const isFilterValueValid = computed(
	() =>
		filterField.value !== undefined &&
		isValidPermissionGrantFilterValue(
			filterField.value,
			trimmedFilterValue.value,
		),
);
const showFilterValueHint = computed(
	() =>
		filterField.value?.options === undefined &&
		trimmedFilterValue.value !== '' &&
		!isFilterValueValid.value,
);
watch(filterParam, () => {
	filterValue.value = '';
});
const addFilter = (): void => {
	if (!isFilterValueValid.value) return;
	emit(
		'update:filters',
		withPermissionGrantFilter(props.filters, {
			param: filterParam.value,
			value: trimmedFilterValue.value,
		}),
	);
	filterValue.value = '';
};
const removeFilter = (param: string): void => {
	emit('update:filters', withoutPermissionGrantFilter(props.filters, param));
};
const clearFilters = (): void => {
	filterValue.value = '';
	emit('update:filters', []);
};
const filterDescriptions = computed(() =>
	props.filters.map((filter) => ({
		param: filter.param,
		description: describePermissionGrantFilter(filter),
	})),
);
const hasFilters = computed(() => props.filters.some(Boolean));
</script>

<template>
	<div class="permissions-filter-bar">
		<form class="permissions-filter" @submit.prevent="addFilter">
			<label class="permissions-filter-control">
				<span>Filter by</span>
				<select v-model="filterParam">
					<option
						v-for="field in PERMISSION_GRANT_FILTER_FIELDS"
						:key="field.param"
						:value="field.param"
					>
						{{ field.label }}
					</option>
				</select>
			</label>
			<label class="permissions-filter-control">
				<span>Value</span>
				<select v-if="filterField?.options" v-model="filterValue">
					<option value="" disabled>Select a value</option>
					<option
						v-for="option in filterField.options"
						:key="option.value"
						:value="option.value"
					>
						{{ option.label }}
					</option>
				</select>
				<input
					v-else
					v-model="filterValue"
					type="text"
					:placeholder="
						filterField?.acceptsMe ? 'Keycloak UUID or “me”' : 'Keycloak UUID'
					"
					:aria-invalid="showFilterValueHint"
				/>
			</label>
			<CustomButton submit color="blue" :disabled="!isFilterValueValid">
				Add filter
			</CustomButton>
			<CustomButton
				:disabled="!hasFilters && !resultsFiltered && filterValue === ''"
				@click="clearFilters"
			>
				Clear all
			</CustomButton>
		</form>
		<p v-if="showFilterValueHint" class="text-gray-500" role="status">
			Enter a full Keycloak UUID{{
				filterField?.acceptsMe ? ' or “me”' : ''
			}}
			to filter by {{ filterField?.label.toLowerCase() }}.
		</p>
		<ul
			v-if="hasFilters"
			class="permissions-filter-applied"
			aria-label="Applied filters"
		>
			<li v-for="applied in filterDescriptions" :key="applied.param">
				<span>{{ applied.description }}</span>
				<button
					type="button"
					:aria-label="`Remove filter ${applied.description}`"
					@click="removeFilter(applied.param)"
				>
					<XMarkIcon class="icon" aria-hidden="true" />
				</button>
			</li>
		</ul>
	</div>
</template>

<style scoped>
.permissions-filter-bar {
	padding: var(--accessible-spacing--1x);
	display: flex;
	flex-direction: column;
	gap: var(--accessible-spacing--1x);
}

.permissions-filter-bar p {
	margin: 0;
}

.permissions-filter {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	gap: var(--accessible-spacing--1x);
}

.permissions-filter-applied {
	display: flex;
	flex-wrap: wrap;
	gap: var(--accessible-spacing--1x);
	margin: 0;
	padding: 0;
	list-style: none;
}

.permissions-filter-applied li {
	display: inline-flex;
	align-items: center;
	gap: var(--fixed-spacing--halfx);
	border-radius: var(--fixed-spacing--halfx);
	background: var(--color--gray--light);
	padding: var(--fixed-spacing--halfx) var(--fixed-spacing--1x);
}

.permissions-filter-applied button {
	display: inline-flex;
	border: 0;
	background: none;
	cursor: pointer;
	padding: 0;
	color: inherit;
}

.permissions-filter-applied .icon {
	width: 1em;
	height: 1em;
}

.permissions-filter-control {
	display: flex;
	flex-direction: column;
	gap: var(--fixed-spacing--halfx);
}

.permissions-filter-control select,
.permissions-filter-control input {
	border: 2px solid var(--color--gray--light);
	border-radius: var(--fixed-spacing--halfx);
	background: white;
	min-width: 16rem;
	height: var(--button--height);
	padding: 0 10px;
	font-size: var(--font-size);
}
</style>
