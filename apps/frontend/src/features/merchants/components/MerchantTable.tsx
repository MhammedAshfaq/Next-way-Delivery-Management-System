import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { type Column, DataTable } from '../../../components/ui/DataTable';
import { merchantPath } from '../../../config/routes';
import { formatPhone } from '../../../lib/format';
import type { Merchant } from '../api/merchants.api';
import { AutoAdjustBadge } from './AutoAdjustBadge';

const LINK = 'underline-offset-4 hover:underline';

// Address gets the space that is left.
const COLUMNS: Column<Merchant>[] = [
  {
    label: 'Code',
    width: 'w-30 @7xl:w-[10%]',
    className: 'whitespace-nowrap text-muted',
    render: (merchant) => (
      <Link to={merchantPath(merchant.id)} className={LINK}>
        {merchant.merchantCode}
      </Link>
    ),
  },
  {
    label: 'Merchant name',
    width: 'w-[26%]',
    className: 'wrap-anywhere',
    isRowHeader: true,
    render: (merchant) => (
      <Link to={merchantPath(merchant.id)} className={`${LINK} font-semibold text-ink`}>
        {merchant.name}
      </Link>
    ),
  },
  {
    label: 'Phone',
    width: 'w-40 @7xl:w-[14%]',
    className: 'truncate',
    render: (merchant) => formatPhone(merchant.phoneCountryCode, merchant.phoneNumber),
  },
  {
    label: 'Address',
    className: 'truncate',
    title: (merchant) => merchant.address,
    render: (merchant) => merchant.address,
  },
  {
    label: 'Auto adjust',
    width: 'w-30 @7xl:w-[10%]',
    render: (merchant) => <AutoAdjustBadge isEnabled={merchant.autoAdjust} />,
  },
];

interface MerchantTableProps {
  merchants: Merchant[];
  /** Shown inside the table when it has no rows, such as "No merchants found". */
  emptyText: string;
  /** Icons for one row. Leave it out when the signed-in user may change nothing. */
  renderActions?: (merchant: Merchant) => ReactNode;
}

export function MerchantTable({ merchants, emptyText, renderActions }: MerchantTableProps) {
  const columns: Column<Merchant>[] = renderActions
    ? [
        ...COLUMNS,
        { label: 'Actions', width: 'w-25', align: 'right', isPinned: true, render: renderActions },
      ]
    : COLUMNS;
  return (
    <DataTable
      label="Merchants"
      columns={columns}
      rows={merchants}
      getRowKey={(merchant) => merchant.id}
      emptyText={emptyText}
    />
  );
}
