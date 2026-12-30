import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { type Column, DataTable } from '../../../components/ui/DataTable';
import { userPath } from '../../../config/routes';
import { formatDate, formatPhone } from '../../../lib/format';
import type { User } from '../api/users.api';
import { fullName, roleNames } from '../format';
import { StatusBadge } from './StatusBadge';

const LINK = 'underline-offset-4 hover:underline';

// Fixed widths, so both tabs line up. Email gets the space that is left, and on wide screens
// every column grows, so no single gap stands out.
const COLUMNS: Column<User>[] = [
  {
    label: 'Code',
    width: 'w-30 @7xl:w-[10%]',
    className: 'whitespace-nowrap text-muted',
    render: (user) => (
      <Link to={userPath(user.id)} className={LINK}>
        {user.employeeCode}
      </Link>
    ),
  },
  {
    label: 'Name',
    width: 'w-[14%] @7xl:w-[18%]',
    className: 'wrap-anywhere',
    isRowHeader: true,
    render: (user) => (
      <Link to={userPath(user.id)} className={`${LINK} font-semibold text-ink`}>
        {fullName(user)}
      </Link>
    ),
  },
  {
    label: 'Mobile',
    width: 'w-40 @7xl:w-[13%]',
    className: 'truncate',
    render: (user) => formatPhone(user.mobileCountryCode, user.mobileNumber),
  },
  {
    label: 'Email',
    className: 'truncate',
    title: (user) => user.email ?? undefined,
    render: (user) => user.email ?? '–',
  },
  { label: 'Role', width: 'w-32 @7xl:w-[12%]', render: roleNames },
  {
    label: 'Status',
    width: 'w-22 @7xl:w-[9%]',
    render: (user) => <StatusBadge status={user.status} />,
  },
  {
    label: 'Created',
    width: 'w-28 @7xl:w-[10%]',
    className: 'whitespace-nowrap',
    render: (user) => formatDate(user.createdAt),
  },
];

interface UserTableProps {
  /** Names the table for screen readers. */
  label: string;
  users: User[];
  /** Shown inside the table when it has no rows, such as "No users found". */
  emptyText: string;
  /** Icons for one row. Leave it out when the signed-in user may change nothing. */
  renderActions?: (user: User) => ReactNode;
}

/** The columns that users and admins share. */
export function UserTable({ label, users, emptyText, renderActions }: UserTableProps) {
  const columns: Column<User>[] = renderActions
    ? [
        ...COLUMNS,
        { label: 'Actions', width: 'w-25', align: 'right', isPinned: true, render: renderActions },
      ]
    : COLUMNS;
  return (
    <DataTable
      label={label}
      columns={columns}
      rows={users}
      getRowKey={(user) => user.id}
      emptyText={emptyText}
    />
  );
}
