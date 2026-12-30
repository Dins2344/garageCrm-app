import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';
import Badge, { statusTone } from './Badge';
import Button from './Button';
import Chip from './Chip';
import NavRow from './NavRow';
import SearchBox from './SearchBox';
import SummaryPanel from './SummaryPanel';
import { Text } from './Text';
import { fonts, radius, tones } from '../theme';

describe('Text', () => {
  it('draws in the body font, and lets a style choose the display font', async () => {
    await render(<><Text>Read me</Text><Text style={{ fontFamily: fonts.display }}>Heading</Text></>);
    expect(StyleSheet.flatten(screen.getByText('Read me').props.style).fontFamily).toBe(fonts.body);
    expect(StyleSheet.flatten(screen.getByText('Heading').props.style).fontFamily).toBe(fonts.display);
  });
});

describe('Button', () => {
  it('blocks taps and hides its label while loading', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} loading testID="save" />);
    await fireEvent.press(screen.getByTestId('save'));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.queryByText('Save')).toBeNull();
    expect(screen.getByLabelText('Save')).toBeTruthy();
  });

  it('blocks taps while disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByText('Save'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('Badge', () => {
  it('reads a status the same way everywhere, and falls back to neutral', () => {
    expect(statusTone('paid')).toBe('success');
    expect(statusTone('cancelled')).toBe('danger');
    expect(statusTone('something_new')).toBe('neutral');
    expect(statusTone(undefined)).toBe('neutral');
  });

  it('shows a status value as words, in its tone', async () => {
    await render(<Badge status="quality_check" label="quality_check" />);
    expect(StyleSheet.flatten(screen.getByText('quality check').props.style).color).toBe(tones.purple.fg);
  });
});

describe('Chip', () => {
  it('tells a screen reader whether it is selected', async () => {
    await render(<Chip label="Paid" selected onPress={jest.fn()} testID="chip" />);
    expect(screen.getByTestId('chip').props.accessibilityState).toEqual({ selected: true });
  });
});

describe('SearchBox', () => {
  it('offers to clear only when there is something to clear', async () => {
    const onChangeText = jest.fn();
    await render(<SearchBox value="" onChangeText={onChangeText} placeholder="Search" />);
    expect(screen.queryByLabelText('Clear search')).toBeNull();
    await screen.rerender(<SearchBox value="swift" onChangeText={onChangeText} placeholder="Search" />);
    await fireEvent.press(screen.getByLabelText('Clear search'));
    expect(onChangeText).toHaveBeenCalledWith('');
  });
});

describe('NavRow', () => {
  it('does nothing when disabled', async () => {
    const onPress = jest.fn();
    await render(<NavRow icon="cube-outline" title="Inventory" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByText('Inventory'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('SummaryPanel', () => {
  it('shows every line and the total', async () => {
    await render(<SummaryPanel rows={[{ label: 'Subtotal', value: '100' }, { label: 'GST (18%)', value: '18' }]} totalLabel="Grand Total" total="118" />);
    ['Subtotal', '100', 'GST (18%)', '18', 'Grand Total', '118'].forEach(t => expect(screen.getByText(t)).toBeTruthy());
  });
});

it('keeps every corner square except true circles', () => {
  const { full, ...rest } = radius;
  expect(full).toBeGreaterThan(0);
  expect(Object.values(rest).every(r => r === 0)).toBe(true);
});
