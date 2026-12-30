import { UserListView } from '../components/UserListView';

/** Every admin except the signed-in user. */
export function AdminsPage() {
  return <UserListView key="admins" isAdmins />;
}
