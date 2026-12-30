import { UserListView } from '../components/UserListView';

/** Everyone who is not an admin, such as delivery users. */
export function UsersPage() {
  return <UserListView key="users" isAdmins={false} />;
}
