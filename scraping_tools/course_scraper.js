function findAscDoc(test) {
    const docs = [document];
    for (let f = 0; f < window.frames.length; f++) {
        try { docs.push(window.frames[f].document); } catch (e) { /* cross-origin frame */ }
    }
    return docs.find(test);
}

// The ASC page is built from frames, and the course table is not always in frames[2].
const courseDoc = findAscDoc(d => d.querySelectorAll('table')[1]?.querySelector('tbody tr'));
if (!courseDoc) throw new Error('Course table not found. Open a department page on ASC first.');
dept_tr_list = courseDoc.querySelectorAll('table')[1].querySelectorAll('tbody tr');

course_list = [];

dept_tr_list.forEach(tr => {
	tds = tr.querySelectorAll('td');
	if(tds.length != 13){return};
	a_link = tds[2].querySelector('a')

	course_list.push({
		"serial_no": tds[0].innerText,
		"type": tds[1].innerText,
		"code": a_link.innerText,
		"link": a_link.href,
		"name": tds[3].innerText,
		"course_type": tds[4].innerText,
		"instructor": tds[6].innerText,
		"slot": tds[8].innerText
	});
})

JSON.stringify(course_list)