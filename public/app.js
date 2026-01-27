function confirmDelete(id) {
    if (confirm(`Are you sure you want to delete this customer with ID ${id}?`)) {
        window.location.href = `/customers/delete/${id}`;
    }
}
