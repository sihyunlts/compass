<svelte:options runes={true} />

<script lang="ts">
  import { touchGestures } from '../../features/touch-gestures';
  import type { RendererControlChange } from '../../../devices/control-types';
  import {
    createModulationParameterKey,
    type ModulationParameterState,
    type ModulationStateByParameter,
  } from '../../../shared/contracts/preview/modulation';
  import {
    formatNumericParameterDisplay,
    type NumericParameterDisplay,
    type NumericParameterRule,
  } from '../../../devices/numeric-parameters';
  import type {
    FieldShellLabelVisibility,
    FieldShellLayout,
    FieldShellSize,
  } from '../fields/FieldShell.svelte';
  import FieldShell from '../fields/FieldShell.svelte';
  import ModulatableControl from './ModulatableControl.svelte';
  import ModulationIndicator from './ModulationIndicator.svelte';
  import {
    resolveLinearModulationRangeFillRatio,
    resolveModulationDisplayDomain,
  } from './modulation-display-domain';
  import { resolveDisplayedModulationStates } from '../../features/preview/modulation-display-selection.svelte';
  import { buildNumericInputControlChange } from '../../features/rack/control-target';

  const MODULATION_CORNER_REDUCTION_START = 0.9;
  const MODULATION_MIN_CORNER_SCALE = 0.5;

  let {
    label,
    value,
    dataAction,
    dataId,
    dataParam,
    parameter,
    display,
    displayText,
    step,
    dragStep,
    min,
    max,
    dragPixelsPerStep,
    ariaLabel,
    layout = 'stacked',
    size = 'default',
    labelVisibility = 'visible',
    fill = false,
    modulationStateByParameter = {},
    readonly = false,
    disabled = false,
    tabindex,
    class: className = '',
    onControlChange,
  } = $props<{
    label: string;
    value: number;
    dataAction: string;
    dataId: string;
    dataParam?: string;
    parameter?: NumericParameterRule;
    display?: NumericParameterDisplay;
    displayText?: string;
    step?: number | string;
    dragStep?: number;
    min?: number | string;
    max?: number | string;
    dragPixelsPerStep?: number;
    ariaLabel?: string;
    layout?: FieldShellLayout;
    size?: FieldShellSize;
    labelVisibility?: FieldShellLabelVisibility;
    fill?: boolean;
    modulationStateByParameter?: ModulationStateByParameter;
    readonly?: boolean;
    disabled?: boolean;
    tabindex?: number | string;
    class?: string;
    onControlChange: (change: RendererControlChange) => void;
  }>();

  const resolvedStep = $derived(step ?? parameter?.input.step);
  const resolvedMin = $derived(min ?? parameter?.input.min);
  const resolvedMax = $derived(max ?? parameter?.input.max);
  const resolvedDragPixelsPerStep = $derived(
    dragPixelsPerStep ?? parameter?.input.dragPixelsPerStep,
  );
  const resolvedDisplay = $derived(display ?? parameter?.display);
  const resolvedUnit = $derived(resolvedDisplay?.unit);
  const resolvedAriaLabel = $derived(ariaLabel ?? label);
  const resolvedClassName = $derived(
    `${className} ${disabled ? 'number-field-disabled' : ''}`.trim(),
  );
  const modulationDomain = $derived(resolveModulationDisplayDomain({
    min: resolvedMin,
    max: resolvedMax,
    step: resolvedStep,
    circular: parameter?.input.dragMode === 'circular',
  }));
  const modulationParameterKey = $derived(
    dataParam ? createModulationParameterKey(dataId, dataParam) : '',
  );
  const modulationStates = $derived(
    modulationParameterKey ? modulationStateByParameter[modulationParameterKey] ?? [] : [],
  );
  const displayedModulationStates = $derived(
    resolveDisplayedModulationStates(modulationParameterKey, modulationStates),
  );
  const modulationRangeFillRatio = $derived(Math.max(
    0,
    ...displayedModulationStates
      .map((state: ModulationParameterState) => resolveLinearModulationRangeFillRatio(
        state.amount,
        modulationDomain,
      )),
  ));
  const modulationCornerScale = $derived(
    modulationRangeFillRatio <= MODULATION_CORNER_REDUCTION_START
      ? 1
      : 1 - Math.min(
          (modulationRangeFillRatio - MODULATION_CORNER_REDUCTION_START)
            / (1 - MODULATION_CORNER_REDUCTION_START),
          1,
        ) * (1 - MODULATION_MIN_CORNER_SCALE),
  );
  const displayValue = $derived.by(() => {
    const valueText = String(value);
    return resolvedDisplay
      ? formatNumericParameterDisplay(resolvedDisplay, value, valueText)
      : valueText;
  });
  const hasDisplayOverlay = $derived(
    displayText !== undefined || resolvedUnit !== undefined,
  );
  const resolvedDisplayText = $derived(displayText ?? displayValue);

  const emitChange = (event: Event, finalize: boolean): void => {
    const change = buildNumericInputControlChange(event, {
      action: dataAction,
      deviceId: dataId,
      paramKey: dataParam,
      finalize,
    });
    if (change) {
      onControlChange(change);
    }
  };

</script>

<FieldShell
  {label}
  {layout}
  {size}
  {labelVisibility}
  {fill}
  class={resolvedClassName}
>
  <ModulatableControl
    class="field-control number-field-control"
    states={modulationStates}
    parameterKey={modulationParameterKey}
    modulationContextDeviceId={dataId}
    modulationContextParamKey={dataParam ?? ''}
    domain={modulationDomain}
    cornerScale={modulationCornerScale}
    step={resolvedStep}
    display={resolvedDisplay}
    dragPixelsPerStep={resolvedDragPixelsPerStep}
    {onControlChange}
  >
    <input
      class:has-display-overlay={hasDisplayOverlay}
      use:touchGestures={{ contextMenu: false, enabled: !disabled && !readonly }}
      type="number"
      step={resolvedStep}
      data-drag-step={dragStep}
      min={resolvedMin}
      max={resolvedMax}
      value={value}
      data-control-action={dataAction}
      data-device-id={dataId}
      data-param={dataParam}
      data-drag-mode={parameter?.input.dragMode}
      data-drag-pixels-per-step={resolvedDragPixelsPerStep}
      aria-label={resolvedAriaLabel}
      {readonly}
      {disabled}
      {tabindex}
      oninput={(event: Event) => emitChange(event, false)}
      onchange={(event: Event) => emitChange(event, true)}
    />
    {#if hasDisplayOverlay}
      <span
        class="numeric-value-display number-field-display-value"
        class:is-compact={size === 'compact'}
        aria-hidden="true"
      >
        {resolvedDisplayText}
      </span>
    {/if}
    <ModulationIndicator
      states={displayedModulationStates}
      domain={modulationDomain}
      displayMode="linear"
    />
  </ModulatableControl>
</FieldShell>

<style lang="scss">
  :global(.control-field.number-field-disabled) {
    opacity: 0.6;
  }

  :global(.number-field-control > input:disabled) {
    cursor: default;
  }

  :global(.number-field-control) {
    overflow: hidden;
    border-radius: var(--radius-4);
    border-bottom-right-radius: calc(
      var(--radius-4) * var(--modulation-control-corner-scale)
    );
    border-bottom-left-radius: calc(
      var(--radius-4) * var(--modulation-control-corner-scale)
    );
  }

  :global(.number-field-control > input) {
    width: 100%;
    height: 100%;
    font-size: var(--text-13);
    border-bottom-right-radius: inherit;
    border-bottom-left-radius: inherit;
  }

  .number-field-display-value {
    position: absolute;
    left: 0;
    bottom: 0;
    width: 100%;

    &.is-compact {
      height: var(--gap-20);
      padding: 0 var(--gap-6);
      font-size: var(--text-12);
    }
  }

</style>
