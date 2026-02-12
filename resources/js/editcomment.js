document.addEventListener('DOMContentLoaded', () => {
    const commentList = document.getElementById('comment-list');
    if (!commentList) return;

    commentList.addEventListener('click', (e) => {
        // edit button click
        const editBtn = e.target.closest('.comment-edit-btn');
        if (editBtn) {
            const wrapper = editBtn.closest('.comment-wrapper');
            wrapper.querySelector('.comment-view-mode').style.display = 'none';
            wrapper.querySelector('.comment-edit-mode').style.display = 'block';
            return;
        }

        // cancel button click
        const cancelBtn = e.target.closest('.comment-cancel-btn');
        if (cancelBtn) {
            const wrapper = cancelBtn.closest('.comment-wrapper');
            wrapper.querySelector('.comment-edit-mode').style.display = 'none';
            wrapper.querySelector('.comment-view-mode').style.display = 'block';
            return;
        }
    });

    // listen for 'submit' on the container, not the form itself
    commentList.addEventListener('submit', async (e) => {

        // check if the thing submitting is actually one of our edit forms
        if (e.target.classList.contains('comment-edit-mode')) {
            e.preventDefault();

            const form = e.target;
            const wrapper = form.closest('.comment-wrapper');
            const contentInput = wrapper.querySelector('.edit-comment-content');

            try {
                const response = await fetch(form.action, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ content: contentInput.value })
                });

                if (response.ok) {
                    wrapper.querySelector('.comment-text').innerText = contentInput.value;
                    form.style.display = 'none';
                    wrapper.querySelector('.comment-view-mode').style.display = 'block';
                } else {
                    console.error('Server status:', response.status);
                }
            } catch (err) {
                console.error(err);
            }
        }
    });
});