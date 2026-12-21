// Entry of the kitvas UI kit: everything a prototype can import from '@kit'.

// The typeface: imported here so the bundler inlines the font files (see the partial).
import '../scss/core/_font.scss';

export { Button, type ButtonProps } from './action/Button.tsx';
export { IconButton, type IconButtonProps } from './action/IconButton.tsx';
export { Link, type LinkProps } from './action/Link.tsx';
export { Avatar, type AvatarProps } from './display/Avatar.tsx';
export { Badge, type BadgeProps } from './display/Badge.tsx';
export { Chip, type ChipProps } from './display/Chip.tsx';
export { Count, type CountProps } from './display/Count.tsx';
export { BarChart, type BarChartProps } from './display/charts/BarChart.tsx';
export { LineChart, type LineChartProps } from './display/charts/LineChart.tsx';
export { SplitBar, type SplitBarProps } from './display/charts/SplitBar.tsx';
export { DescriptionList, type DescriptionListProps } from './display/DescriptionList.tsx';
export { Disclosure, type DisclosureProps } from './display/Disclosure.tsx';
export { Dot, type DotProps } from './display/Dot.tsx';
export { Message, type MessageProps } from './display/events/Message.tsx';
export { Timeline, type TimelineItem, type TimelineProps } from './display/events/Timeline.tsx';
export { Gallery, type GalleryProps } from './display/Gallery.tsx';
export { Icon, type IconProps } from './display/Icon.tsx';
export { ICON_NAMES, ICON_SHAPES, type IconName, type IconShape } from './display/icon-paths.ts';
export { List, type ListProps } from './display/List.tsx';
export { Marquee, type MarqueeProps } from './display/Marquee.tsx';
export { Meter, type MeterProps } from './display/Meter.tsx';
export { Pill, type PillProps } from './display/Pill.tsx';
export { Price, type PriceProps } from './display/Price.tsx';
export { Reveal, type RevealProps } from './display/Reveal.tsx';
export { RevealText, type RevealTextProps } from './display/RevealText.tsx';
export { Swatch, type SwatchProps } from './display/Swatch.tsx';
export { Figures, type FiguresProps } from './display/stat/Figures.tsx';
export { Stat, type StatProps } from './display/stat/Stat.tsx';
export { Table, type TableColumn, type TableProps } from './display/Table.tsx';
export { Alert, type AlertProps } from './feedback/Alert.tsx';
export { EmptyState, type EmptyStateProps } from './feedback/EmptyState.tsx';
export { Progress, type ProgressProps } from './feedback/Progress.tsx';
export { Skeleton, type SkeletonProps } from './feedback/Skeleton.tsx';
export { Calendar, type CalendarProps } from './input/Calendar.tsx';
export { Checkbox, type CheckboxProps } from './input/Checkbox.tsx';
export { Combobox, type ComboboxProps } from './input/Combobox.tsx';
export { DateField, type DateFieldProps } from './input/DateField.tsx';
export { DateRange, type DateRangeProps } from './input/DateRange.tsx';
export { FieldGroup, type FieldGroupProps } from './input/FieldGroup.tsx';
export { Input, type InputProps } from './input/Input.tsx';
export { Radio, type RadioOption, type RadioProps } from './input/Radio.tsx';
export { RangeSlider, type RangeSliderProps } from './input/RangeSlider.tsx';
export { Search, type SearchProps } from './input/Search.tsx';
export {
  SegmentedControl,
  type SegmentedControlProps,
  type SegmentedOption,
} from './input/SegmentedControl.tsx';
export { Select, type SelectOption, type SelectProps } from './input/Select.tsx';
export { Slider, type SliderProps } from './input/Slider.tsx';
export { Stepper, type StepperProps } from './input/Stepper.tsx';
export { Switch, type SwitchProps } from './input/Switch.tsx';
export { Textarea, type TextareaProps } from './input/Textarea.tsx';
export { AppShell, type AppShellProps } from './layout/AppShell.tsx';
export { Band, type BandProps } from './layout/Band.tsx';
export { Bar, type BarProps } from './layout/Bar.tsx';
export { Card, type CardProps } from './layout/Card.tsx';
export { Container, type ContainerProps } from './layout/Container.tsx';
export { Grid, type GridProps } from './layout/Grid.tsx';
export { Group, type GroupProps } from './layout/Group.tsx';
export { Inverse, type InverseProps } from './layout/Inverse.tsx';
export { Island, type IslandProps } from './layout/Island.tsx';
export { PageHeader, type PageHeaderProps } from './layout/PageHeader.tsx';
export { Row, type RowProps } from './layout/Row.tsx';
export { Separator, type SeparatorProps } from './layout/Separator.tsx';
export { Stack, type StackProps } from './layout/Stack.tsx';
export {
  TimeGrid,
  type TimeGridDay,
  type TimeGridItem,
  type TimeGridProps,
} from './layout/TimeGrid.tsx';
export { Breadcrumbs, type BreadcrumbsProps, type Crumb } from './navigation/Breadcrumbs.tsx';
export { Menu, type MenuItem, type MenuProps } from './navigation/Menu.tsx';
export { Nav, type NavItem, type NavProps } from './navigation/Nav.tsx';
export { NavDrawer, type NavDrawerProps } from './navigation/NavDrawer.tsx';
export { Pagination, type PaginationProps } from './navigation/Pagination.tsx';
export { type Step, Steps, type StepsProps } from './navigation/Steps.tsx';
export { type TabItem, Tabs, type TabsProps } from './navigation/Tabs.tsx';
export { Dialog, type DialogProps } from './overlay/Dialog.tsx';
export { Drawer, type DrawerProps } from './overlay/Drawer.tsx';
export { Popover, type PopoverProps } from './overlay/Popover.tsx';
export { Toast, type ToastProps } from './overlay/Toast.tsx';
export { Toaster, type ToasterMessage, type ToasterProps } from './overlay/Toaster.tsx';
export { Tooltip, type TooltipProps } from './overlay/Tooltip.tsx';
export { CodeBlock, type CodeBlockProps } from './typography/CodeBlock.tsx';
export { Heading, type HeadingProps } from './typography/Heading.tsx';
export { Kbd, type KbdProps } from './typography/Kbd.tsx';
export { Text, type TextProps } from './typography/Text.tsx';
