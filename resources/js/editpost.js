document.addEventListener('DOMContentLoaded', () => {
    const viewMode = document.getElementById('post-view-mode');
    const editMode = document.getElementById('post-edit-mode');
    const editBtn = document.getElementById('post-edit-btn');
    const cancelBtn = document.getElementById('post-cancel-btn');

    // select comment form
    const commentForm = document.getElementById('comment-form');

    // helper function to safely toggle the form
    const toggleCommentForm = (show) => {
        if (commentForm) {
            commentForm.style.display = show ? 'block' : 'none';
        }
    };

    // toggle Modes
    if (editBtn) {
        editBtn.addEventListener('click', () => {
            viewMode.style.display = 'none';
            editMode.style.display = 'block';

            // hide comment form when editing starts
            toggleCommentForm(false);
        });
    }

    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
            editMode.style.display = 'none';
            viewMode.style.display = 'block';

            // show comment form when cancelled
            toggleCommentForm(true);
        });
    }

    // handle submit
    editMode.addEventListener('submit', async (e) => {
        e.preventDefault();

        const titleInput = document.getElementById('edit-title');
        const contentInput = document.getElementById('edit-content');

        const formData = {
            title: titleInput.value,
            content: contentInput.value
        };

        try {
            const response = await fetch(editMode.action, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            if (response.ok) {
                const data = await response.json();

                // update elements
                document.getElementById('post-title').innerText = data.post.title;
                document.getElementById('post-content').innerText = data.post.content;

                // hide the edit form
                editMode.style.display = 'none';
                // show the static view div
                viewMode.style.display = 'block';

                // show comment form on successful save
                toggleCommentForm(true);
            } else {
                alert('Server error: Could not update post');
            }
        } catch (err) {
            console.error(err);
        }
    });
});